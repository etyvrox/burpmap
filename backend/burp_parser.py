"""Parser for Burp Suite XML export files."""
import base64
import json
import re
import urllib.parse
import xml.etree.ElementTree as ET
import logging
from typing import List, Dict, Any, Optional

logger = logging.getLogger(__name__)


def parse_burp_xml(content: bytes) -> List[Dict[str, Any]]:
    """Parse Burp Suite XML export and return list of endpoint dicts.
    OPTIONS requests are automatically excluded.
    """
    try:
        content_str = content.decode('utf-8', errors='replace')
        # Strip DOCTYPE declaration (causes issues with ElementTree)
        content_str = re.sub(r'<!DOCTYPE\s[^[>]*(?:\[.*?\])?\s*>', '', content_str, flags=re.DOTALL)
        root = ET.fromstring(content_str.encode('utf-8'))
    except ET.ParseError as e:
        raise ValueError(f"Invalid XML format: {e}")

    endpoints = []
    for item in root.findall('item'):
        try:
            ep = _parse_item(item)
            if ep is not None:
                endpoints.append(ep)
        except Exception as e:
            logger.warning(f"Skipping item due to parse error: {e}")
    return endpoints


def _get_text(item, tag: str, default: str = '') -> str:
    el = item.find(tag)
    if el is None:
        return default
    return (el.text or default).strip()


def _decode_field(item, tag: str) -> str:
    """Decode a potentially base64-encoded field (request/response)."""
    el = item.find(tag)
    if el is None:
        return ''
    raw = el.text or ''
    if el.get('base64', 'false').lower() == 'true' and raw:
        try:
            return base64.b64decode(raw).decode('utf-8', errors='replace')
        except Exception:
            return raw
    return raw


def _parse_item(item) -> Optional[Dict[str, Any]]:
    method = _get_text(item, 'method')
    if not method:
        return None
    # Skip OPTIONS
    if method.upper() == 'OPTIONS':
        return None

    url = _get_text(item, 'url')

    host_el = item.find('host')
    host = ''
    if host_el is not None:
        host = (host_el.text or '').strip()

    port = int(_get_text(item, 'port', '0') or '0')
    protocol = _get_text(item, 'protocol', 'http')
    path = _get_text(item, 'path', '/')
    extension = _get_text(item, 'extension', '')
    mime_type = _get_text(item, 'mimetype', '')
    comment = _get_text(item, 'comment', '')

    status_code = 0
    try:
        status_code = int(_get_text(item, 'status', '0') or '0')
    except ValueError:
        pass

    response_length = 0
    try:
        response_length = int(_get_text(item, 'responselength', '0') or '0')
    except ValueError:
        pass

    request_data = _decode_field(item, 'request')
    response_data = _decode_field(item, 'response')

    # Normalize path (strip query string for path field, keep params separate)
    clean_path = path.split('?')[0] if '?' in path else path

    param_names = _extract_params(path, request_data, method)

    return {
        'url': url,
        'host': host,
        'port': port,
        'protocol': protocol,
        'method': method.upper(),
        'path': clean_path,
        'extension': extension,
        'status_code': status_code,
        'response_length': response_length,
        'mime_type': mime_type,
        'comment': comment,
        'request': request_data,
        'response': response_data,
        'param_names': json.dumps(param_names),
    }


def _extract_params(path: str, request_data: str, method: str) -> List[str]:
    """Extract parameter names from URL query string and request body."""
    params = set()

    # Query string params from path
    if '?' in path:
        qs = path.split('?', 1)[1]
        try:
            for key in urllib.parse.parse_qs(qs).keys():
                params.add(key)
        except Exception:
            pass

    # Body params for state-changing methods
    if method.upper() in ('POST', 'PUT', 'PATCH', 'DELETE') and request_data:
        body = ''
        if '\r\n\r\n' in request_data:
            body = request_data.split('\r\n\r\n', 1)[1]
        elif '\n\n' in request_data:
            body = request_data.split('\n\n', 1)[1]

        body = body.strip()
        if body:
            # Try JSON body
            try:
                obj = json.loads(body)
                if isinstance(obj, dict):
                    params.update(_flatten_keys(obj))
            except Exception:
                pass

            # Try form-encoded body
            try:
                for key in urllib.parse.parse_qs(body).keys():
                    params.add(key)
            except Exception:
                pass

            # Try multipart form names
            boundary_match = re.search(r'name="([^"]+)"', body)
            if boundary_match:
                for m in re.finditer(r'name="([^"]+)"', body):
                    params.add(m.group(1))

    return sorted(params)


def _flatten_keys(obj: dict, prefix: str = '', depth: int = 0) -> List[str]:
    """Flatten JSON object keys up to depth 2."""
    keys = []
    if depth > 2:
        return keys
    for k, v in obj.items():
        full_key = f"{prefix}.{k}" if prefix else k
        keys.append(full_key)
        if isinstance(v, dict):
            keys.extend(_flatten_keys(v, full_key, depth + 1))
    return keys
