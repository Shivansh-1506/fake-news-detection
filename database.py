import sqlite3
import json
import os
from datetime import datetime

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'history.db')

def init_db():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS scan_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            content TEXT NOT NULL,
            classification TEXT NOT NULL,
            confidence REAL NOT NULL,
            fact_score REAL NOT NULL,
            linguistic_score REAL NOT NULL,
            explanation TEXT NOT NULL,
            sources TEXT NOT NULL,
            claims TEXT NOT NULL,
            timestamp TEXT NOT NULL
        )
    ''')
    conn.commit()
    conn.close()

def save_scan(title, content, result):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO scan_history (
            title, content, classification, confidence, fact_score, linguistic_score, explanation, sources, claims, timestamp
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ''', (
        title,
        content,
        result["classification"],
        result["confidence"],
        result["fact_score"],
        result["linguistic_score"],
        result["explanation"],
        json.dumps(result["sources"]),
        json.dumps(result["claims"]),
        datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    ))
    conn.commit()
    scan_id = cursor.lastrowid
    conn.close()
    return scan_id

def get_history(limit=10):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('''
        SELECT id, title, classification, confidence, timestamp 
        FROM scan_history 
        ORDER BY id DESC 
        LIMIT ?
    ''', (limit,))
    rows = cursor.fetchall()
    conn.close()
    
    history = []
    for r in rows:
        history.append({
            "id": r[0],
            "title": r[1],
            "classification": r[2],
            "confidence": r[3],
            "timestamp": r[4]
        })
    return history

def get_scan_details(scan_id):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('''
        SELECT title, content, classification, confidence, fact_score, linguistic_score, explanation, sources, claims, timestamp
        FROM scan_history 
        WHERE id = ?
    ''', (scan_id,))
    row = cursor.fetchone()
    conn.close()
    
    if not row:
        return None
        
    return {
        "title": row[0],
        "content": row[1],
        "classification": row[2],
        "confidence": row[3],
        "fact_score": row[4],
        "linguistic_score": row[5],
        "explanation": row[6],
        "sources": json.loads(row[7]),
        "claims": json.loads(row[8]),
        "timestamp": row[9]
    }

def clear_history():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('DELETE FROM scan_history')
    conn.commit()
    conn.close()
