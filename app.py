from flask import Flask, render_template, request, jsonify
import os
from dotenv import load_dotenv
from agents import AgentOrchestrator
import database

# Load environment variables (e.g. OPENAI_API_KEY)
load_dotenv()

app = Flask(__name__, template_folder='templates', static_folder='static')

# Initialize database
database.init_db()

# Presets representing the 4 main output categories for easy demonstration
PRESETS = [
    {
        "id": "real",
        "title": "NASA's Perseverance Rover Discovers Diverse Organic Molecules on Mars",
        "category": "Real News",
        "excerpt": "NASA's Perseverance rover has found evidence of a diverse variety of organic compounds in Jezero Crater, the ancient lake basin on Mars...",
        "content": "NASA's Perseverance rover has found evidence of a diverse variety of organic compounds in Jezero Crater, the ancient lake basin on Mars. Using its SHERLOC instrument, the rover analyzed rock samples from two distinct formations, revealing chemical signatures that suggest a complex geochemical history. The findings, published in the journal Nature, indicate that Mars once possessed the building blocks for life. However, NASA scientists cautioned that these organic molecules could have formed through non-biological processes, and further analysis by returning the samples to Earth is required."
    },
    {
        "id": "fake",
        "title": "SECRET: COVID-19 Vaccine Contains Tracking Microchips Warns Top Scientist",
        "category": "Fake News / Sensational",
        "excerpt": "A shocking leak from a classified intelligence briefing has exposed a massive global conspiracy...",
        "content": "A shocking leak from a classified intelligence briefing has exposed a massive global conspiracy. According to Dr. Marcus Vance, a top rogue scientist, the COVID-19 vaccines distributed globally contain nano-scale liquid microchips. The secret microchips are designed to track citizens via 5G cellular networks. The report claims the tracking system went online in December 2021 and has already activated in over 4 billion people worldwide. Medical establishments are trying to keep this horrifying proof hidden, but the truth is now revealed."
    },
    {
        "id": "misleading",
        "title": "James Webb Space Telescope Cost Reaches $50 Billion in 2024",
        "category": "Misleading / Numerical Mismatch",
        "excerpt": "Sources within the aerospace agency reveal that the total operational and maintenance budget for the telescope has reached $50 billion...",
        "content": "The James Webb Space Telescope (JWST), built by NASA and launched into orbit to observe the early universe, has reported a staggering new development. Sources within the aerospace agency reveal that the total operational and maintenance budget for the telescope has officially reached $50 billion as of June 2024. This massive spike makes it the most expensive scientific instrument in human history, surpassing all previous estimates by over 400%. Analysts warn that this financial drain might force NASA to shut down other critical deep-space programs."
    },
    {
        "id": "unverified",
        "title": "Mayor of Smallville Announces New Community Garden Project",
        "category": "Unverified Local News",
        "excerpt": "Local authorities in the small town of Smallville have announced the launch of a new community garden project on Oak Street...",
        "content": "Local authorities in the small town of Smallville have announced the launch of a new community garden project on Oak Street. Mayor Timothy Miller stated that the initiative aims to promote sustainable urban farming and provide fresh organic produce to local residents. The garden is scheduled to open in September 2026 and will feature twenty raised beds, a rainwater collection system, and a composting station. Volunteers from the Smallville High School environmental club will help manage the plot."
    }
]

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/presets', methods=['GET'])
def get_presets():
    return jsonify(PRESETS)

@app.route('/api/analyze', methods=['POST'])
def analyze():
    data = request.get_json() or {}
    title = data.get('title', '').strip()
    content = data.get('content', '').strip()
    api_key = data.get('api_key', '').strip()
    
    # Use environment key as default if not passed from front-end
    if not api_key:
        api_key = os.getenv('OPENAI_API_KEY', '')
        
    if not title or not content:
        return jsonify({"error": "Title and content are required fields."}), 400
        
    try:
        orchestrator = AgentOrchestrator()
        # Run agent analysis
        result = orchestrator.analyze_article(title, content, api_key)
        
        # Save to local database history
        scan_id = database.save_scan(title, content, result)
        result["scan_id"] = scan_id
        
        return jsonify(result)
    except Exception as e:
        import traceback
        error_details = traceback.format_exc()
        print(error_details)
        return jsonify({"error": f"An error occurred during agent analysis: {str(e)}"}), 500

@app.route('/api/history', methods=['GET'])
def get_history_list():
    try:
        history = database.get_history(limit=15)
        return jsonify(history)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/history/<int:scan_id>', methods=['GET'])
def get_history_detail(scan_id):
    try:
        details = database.get_scan_details(scan_id)
        if not details:
            return jsonify({"error": "Scan not found."}), 404
        return jsonify(details)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/history/clear', methods=['POST'])
def clear_scans():
    try:
        database.clear_history()
        return jsonify({"status": "success", "message": "History cleared."})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    # Get port from environment or default to 5000
    port = int(os.environ.get('PORT', 5000))
    print(f"Starting Fake News Detection System server on port {port}...")
    app.run(host='0.0.0.0', port=port, debug=True)
