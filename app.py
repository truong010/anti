import os
import re
import time
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# Cache configuration
CACHE_EXPIRY_SECONDS = 600  # 10 minutes cache
cache = {
    'items': [],
    'last_updated': None
}

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def fetch_and_parse_feed():
    """Fetches the XML feed from Google Cloud and parses it into structured items."""
    headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AntigravityBigQueryReleaseNotesApp/1.0'}
    req = urllib.request.Request(FEED_URL, headers=headers)
    
    with urllib.request.urlopen(req, timeout=15) as response:
        xml_data = response.read()
        
    root = ET.fromstring(xml_data)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    entries = root.findall('.//atom:entry', ns)
    
    parsed_items = []
    
    for entry in entries:
        title = entry.find('atom:title', ns)
        date_str = title.text.strip() if title is not None and title.text else "Unknown Date"
        
        updated_el = entry.find('atom:updated', ns)
        updated = updated_el.text.strip() if updated_el is not None and updated_el.text else ""
        
        link_el = entry.find('atom:link', ns)
        link = link_el.attrib.get('href', '') if link_el is not None else ''
        
        content_el = entry.find('atom:content', ns)
        content_html = content_el.text if content_el is not None and content_el.text else ""
        
        # Split content by <h3> tags
        parts = re.split(r'<h3>(.*?)</h3>', content_html)
        
        if len(parts) > 1:
            # The first part is text before the first h3 (usually empty or whitespace)
            # Subsequent parts alternate between header text and the following content
            for i in range(1, len(parts), 2):
                item_type = parts[i].strip()
                item_content = parts[i+1].strip() if i+1 < len(parts) else ""
                
                parsed_items.append({
                    'date_str': date_str,
                    'updated': updated,
                    'link': link,
                    'type': item_type,
                    'content': item_content
                })
        else:
            # Fallback if no h3 found
            parsed_items.append({
                'date_str': date_str,
                'updated': updated,
                'link': link,
                'type': 'General',
                'content': content_html.strip()
            })
            
    return parsed_items

@app.route('/')
def index():
    """Serves the main application page."""
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    """API endpoint to get parsed release notes. Caches results unless refresh=true is specified."""
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    now = time.time()
    
    # Check if cache is valid and refresh is not forced
    if (not force_refresh and 
        cache['items'] and 
        cache['last_updated'] and 
        (now - cache['last_updated']) < CACHE_EXPIRY_SECONDS):
        
        return jsonify({
            'status': 'success',
            'source': 'cache',
            'last_updated': datetime.fromtimestamp(cache['last_updated']).isoformat(),
            'items': cache['items']
        })
        
    try:
        items = fetch_and_parse_feed()
        cache['items'] = items
        cache['last_updated'] = now
        
        return jsonify({
            'status': 'success',
            'source': 'network',
            'last_updated': datetime.fromtimestamp(now).isoformat(),
            'items': items
        })
    except Exception as e:
        # If network fetch fails but we have cached data, return the cached data with a warning
        if cache['items']:
            return jsonify({
                'status': 'warning',
                'message': f"Failed to fetch fresh data: {str(e)}. Returning cached data.",
                'source': 'cache_fallback',
                'last_updated': datetime.fromtimestamp(cache['last_updated']).isoformat(),
                'items': cache['items']
            })
        
        # If no cache exists and fetch fails, return error
        return jsonify({
            'status': 'error',
            'message': f"Failed to load release notes: {str(e)}"
        }), 500

if __name__ == '__main__':
    # Bind to port 5000 by default
    app.run(host='0.0.0.0', port=5000, debug=True)
