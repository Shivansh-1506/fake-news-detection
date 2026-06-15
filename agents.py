import re
import math
import requests
import json
from collections import Counter
import wikipedia

# Define standard English stopwords to make entity extraction and TF-IDF offline and robust
STOPWORDS = {
    'the', 'a', 'an', 'and', 'but', 'or', 'for', 'nor', 'on', 'at', 'to', 'from',
    'by', 'in', 'out', 'over', 'under', 'again', 'further', 'then', 'once',
    'here', 'there', 'when', 'where', 'why', 'how', 'all', 'any', 'both', 'each',
    'few', 'more', 'most', 'other', 'some', 'such', 'no', 'not', 'only',
    'own', 'same', 'so', 'than', 'too', 'very', 's', 't', 'can', 'will', 'just',
    'should', 'now', 'i', 'me', 'my', 'myself', 'we', 'our', 'ours', 'ourselves',
    'you', "you're", "you've", "you'll", "you'd", 'your', 'yours', 'yourself', 'yourselves',
    'he', 'him', 'his', 'himself', 'she', "she's", 'her', 'hers', 'herself', 'it',
    "it's", 'its', 'itself', 'they', 'them', 'their', 'theirs', 'themselves',
    'what', 'which', 'who', 'whom', 'this', 'that', "that'll", 'these', 'those',
    'am', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had',
    'having', 'do', 'does', 'did', 'doing', 'would', 'should', 'could', 'ought',
    'i\'m', 'you\'re', 'he\'s', 'she\'s', 'it\'s', 'we\'re', 'they\'re', 'i\'ve',
    'you\'ve', 'we\'ve', 'they\'ve', 'i\'d', 'you\'d', 'he\'d', 'she\'d', 'we\'d',
    'they\'d', 'i\'ll', 'you\'ll', 'he\'ll', 'she\'ll', 'we\'ll', 'they\'ll',
    'isn\'t', 'aren\'t', 'wasn\'t', 'weren\'t', 'hasn\'t', 'haven\'t', 'hadn\'t',
    'doesn\'t', 'don\'t', 'didn\'t', 'won\'t', 'wouldn\'t', 'shan\'t', 'shouldn\'t',
    'can\'t', 'cannot', 'couldn\'t', 'mustn\'t', 'let\'s', 'that\'s', 'who\'s',
    'what\'s', 'here\'s', 'there\'s', 'when\'s', 'where\'s', 'why\'s', 'how\'s',
    'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
    'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august',
    'september', 'october', 'november', 'december', 'said', 'says', 'reported',
    'according', 'also', 'would', 'could', 'people', 'new', 'one', 'two', 'three'
}

# Clickbait / Sensational vocabulary triggers
SENSATIONAL_WORDS = {
    'shocking', 'unbelievable', 'secret', 'miracle', 'conspiracy', 'scandal', 
    'exposed', 'insane', 'destroy', 'tragic', 'horrifying', 'leak', 'revealed',
    'warns', 'terrifying', 'warning', 'must see', 'viral', 'proof', 'proven', 
    'hoax', 'coincidence', 'they don\'t want you to know', 'classified', 'guaranteed'
}

# Pure Python Helper: Tokenizer
def tokenize(text):
    return re.findall(r'\b\w+\b', text.lower())

# Pure Python Helper: TF-IDF and Cosine Similarity
def compute_sentence_similarity(sentence1, sentence2):
    words1 = tokenize(sentence1)
    words2 = tokenize(sentence2)
    
    if not words1 or not words2:
        return 0.0
        
    # Standard TF-IDF-like Cosine Similarity on character n-grams and words
    # To handle short sentences better, we combine word tokens and character 3-grams
    def get_features(words, raw_text):
        features = Counter(words)
        # Add character 3-grams for spelling/substring matching
        for i in range(len(raw_text) - 3):
            features[raw_text[i:i+3].lower()] += 0.5
        return features
        
    feat1 = get_features(words1, sentence1)
    feat2 = get_features(words2, sentence2)
    
    # Cosine Similarity
    dot = 0.0
    for key, val in feat1.items():
        if key in feat2:
            dot += val * feat2[key]
            
    norm1 = math.sqrt(sum(v ** 2 for v in feat1.values()))
    norm2 = math.sqrt(sum(v ** 2 for v in feat2.values()))
    
    if norm1 == 0.0 or norm2 == 0.0:
        return 0.0
        
    return dot / (norm1 * norm2)

class PreprocessingAgent:
    """Agent 1: Cleans text and extracts key entities (people, places, events, dates)."""
    def __init__(self):
        self.name = "Preprocessing & NER Agent"
        
    def run(self, text, logger):
        logger.append(f"[{self.name}] Cleaning input text...")
        # Basic cleaning
        cleaned = re.sub(r'\s+', ' ', text).strip()
        logger.append(f"[{self.name}] Input characters: {len(text)} -> Cleaned characters: {len(cleaned)}")
        
        logger.append(f"[{self.name}] Extracting key entities...")
        # Pure Python rule-based Named Entity Recognition (NER)
        sentences = re.split(r'(?<!\w\.\w.)(?<![A-Z][a-z]\.)(?<=\.|\?)\s', cleaned)
        extracted = []
        
        for sentence in sentences:
            sentence = sentence.strip()
            if not sentence:
                continue
            
            # Find capitalized word chains
            words_in_sentence = re.findall(r'\b\w+\b', sentence)
            capitalized_indices = []
            for idx, w in enumerate(words_in_sentence):
                if w and w[0].isupper():
                    # Ignore starting words if they are common words
                    if idx == 0 and w.lower() in STOPWORDS:
                        continue
                    capitalized_indices.append(idx)
            
            # Group adjacent capitalized words (e.g. "Joe Biden", "World Health Organization")
            if capitalized_indices:
                groups = []
                current_group = [capitalized_indices[0]]
                for idx in capitalized_indices[1:]:
                    if idx == current_group[-1] + 1:
                        current_group.append(idx)
                    elif idx == current_group[-1] + 2 and words_in_sentence[idx-1].lower() in ['of', 'and', 'the', 'for', 'in']:
                        # Include linking words like "of"
                        current_group.append(idx-1)
                        current_group.append(idx)
                    else:
                        groups.append(current_group)
                        current_group = [idx]
                groups.append(current_group)
                
                for g in groups:
                    entity = " ".join([words_in_sentence[i] for i in g])
                    entity_clean = entity.strip('.,()&- ')
                    if len(entity_clean) > 2 and entity_clean.lower() not in STOPWORDS:
                        extracted.append(entity_clean)
                        
        # Get frequency and select top entities
        freq = Counter(extracted)
        top_entities = [item[0] for item in freq.most_common(5)]
        
        logger.append(f"[{self.name}] Extracted entities: {', '.join(top_entities) if top_entities else 'None found'}")
        
        # Split into sentences for claim verification
        cleaned_sentences = [s.strip() for s in sentences if len(s.strip()) > 10]
        
        return {
            "cleaned_text": cleaned,
            "entities": top_entities,
            "sentences": cleaned_sentences
        }

class LinguisticAnalysisAgent:
    """Agent 2: Analyzes linguistic patterns (clickbait vocabulary, subjective tone, punctuation ratios)."""
    def __init__(self):
        self.name = "Linguistic Analysis Agent"
        
    def run(self, text, title, logger):
        logger.append(f"[{self.name}] Inspecting title and text structure...")
        
        # 1. Punctuation checks
        exclamation_count = text.count('!') + title.count('!')
        question_count = text.count('?') + title.count('?')
        
        # 2. Clickbait / Sensational vocabulary check
        words = tokenize(text + " " + title)
        sensational_found = [w for w in words if w in SENSATIONAL_WORDS]
        sensational_ratio = len(sensational_found) / max(len(words), 1)
        
        # 3. Screaming CAPITALIZATION check
        caps_words = re.findall(r'\b[A-Z]{3,}\b', text + " " + title)
        # Filter out common acronyms
        caps_words = [w for w in caps_words if w not in {'USA', 'UK', 'UN', 'CEO', 'NATO', 'WHO', 'AI', 'FBI', 'CIA', 'NASA'}]
        caps_ratio = len(caps_words) / max(len(words), 1)
        
        # 4. Subjectivity / Sentiment Indicators (extreme emotional words)
        emotional_words = re.findall(r'\b(amazing|worst|best|horrible|terrible|disastrous|incredible|unprecedented|massive|huge|complete|absolute|totally|clearly|obviously|definitely)\b', text.lower())
        emotional_ratio = len(emotional_words) / max(len(words), 1)
        
        # Calculate Linguistic Credibility Score (Starts at 100, drops with suspicious indicators)
        credibility_score = 100
        penalties = []
        
        if exclamation_count > 2:
            penalty = min(exclamation_count * 4, 15)
            credibility_score -= penalty
            penalties.append(f"Excessive exclamation marks ({exclamation_count} detected) indicating emotional exaggeration [-{penalty} pts]")
            
        if sensational_found:
            penalty = min(len(sensational_found) * 5, 20)
            credibility_score -= penalty
            penalties.append(f"Sensationalist vocabulary found: {list(set(sensational_found))[:4]} [-{penalty} pts]")
            
        if len(caps_words) > 3:
            penalty = min(len(caps_words) * 3, 15)
            credibility_score -= penalty
            penalties.append(f"All-caps words ('screaming') detected: {caps_words[:4]} [-{penalty} pts]")
            
        if len(emotional_words) > 4:
            penalty = min(len(emotional_words) * 2, 10)
            credibility_score -= penalty
            penalties.append(f"Highly emotional/subjective language patterns detected [-{penalty} pts]")
            
        # Text length sanity check (very short articles are suspicious)
        if len(words) < 30:
            credibility_score -= 15
            penalties.append("Article is extremely short (under 30 words), lacking contextual details [-15 pts]")
            
        credibility_score = max(min(credibility_score, 100), 10)
        
        logger.append(f"[{self.name}] Linguistic Credibility Score: {credibility_score}/100")
        for p in penalties:
            logger.append(f" - {p}")
            
        return {
            "linguistic_score": credibility_score,
            "penalties": penalties,
            "clickbait_ratio": sensational_ratio,
            "caps_ratio": caps_ratio,
            "emotional_ratio": emotional_ratio
        }

class FactVerificationAgent:
    """Agent 3: Gathers supporting evidence from Wikipedia for extracted entities."""
    def __init__(self):
        self.name = "Web Research & Verification Agent"
        
    def run(self, entities, logger):
        logger.append(f"[{self.name}] Querying external Wikipedia knowledge base...")
        evidence = {}
        
        if not entities:
            logger.append(f"[{self.name}] No entities extracted. Skipping search.")
            return evidence
            
        for entity in entities:
            logger.append(f"[{self.name}] Searching Wikipedia for '{entity}'...")
            try:
                # Search Wikipedia
                search_results = wikipedia.search(entity)
                if not search_results:
                    logger.append(f"[{self.name}] No Wikipedia page found for '{entity}'")
                    continue
                    
                # Get summary of top result
                title = search_results[0]
                logger.append(f"[{self.name}] Fetching page summary for '{title}'...")
                summary = wikipedia.summary(title, sentences=6)
                
                evidence[entity] = {
                    "source_title": title,
                    "summary": summary,
                    "url": f"https://en.wikipedia.org/wiki/{title.replace(' ', '_')}"
                }
                logger.append(f"[{self.name}] Successfully retrieved facts for '{title}'")
            except Exception as e:
                logger.append(f"[{self.name}] Error searching '{entity}': {str(e)}")
                
        return evidence

class CrossReferencingAgent:
    """Agent 4: Compares claims in the news article with Wikipedia facts, checking for inconsistencies."""
    def __init__(self):
        self.name = "Cross-Referencing Agent"
        
    def run(self, news_sentences, evidence, logger):
        logger.append(f"[{self.name}] Cross-referencing article statements with Wikipedia evidence...")
        verified_claims = []
        overall_support_score = 0.0
        comparisons_made = 0
        
        if not evidence:
            logger.append(f"[{self.name}] No external evidence available to cross-reference.")
            return {
                "claims": [],
                "fact_score": 50.0,  # Neutral default when no evidence is found
                "unverified_status": True
            }
            
        # For each sentence in the news, find if it matches any facts in the retrieved evidence
        for sentence in news_sentences:
            sentence_clean = sentence.strip()
            if len(tokenize(sentence_clean)) < 6:
                continue
                
            best_match = None
            best_score = 0.0
            matched_entity = None
            
            # Search for best match in all fetched summaries
            for entity, data in evidence.items():
                wiki_summary = data["summary"]
                wiki_sentences = re.split(r'(?<!\w\.\w.)(?<![A-Z][a-z]\.)(?<=\.|\?)\s', wiki_summary)
                
                for wiki_sent in wiki_sentences:
                    score = compute_sentence_similarity(sentence_clean, wiki_sent)
                    if score > best_score:
                        best_score = score
                        best_match = wiki_sent
                        matched_entity = entity
                        
            # If similarity threshold is met, assess verification status
            if best_score >= 0.22:
                comparisons_made += 1
                status = "UNVERIFIED"
                mismatch_reason = None
                
                # Check for numerical / date mismatch (Discrepancy checker)
                news_numbers = set(re.findall(r'\b\d+(?:[\.,]\d+)?\b', sentence_clean))
                wiki_numbers = set(re.findall(r'\b\d+(?:[\.,]\d+)?\b', best_match))
                
                # Only check if both have numbers
                if news_numbers and wiki_numbers:
                    mismatches = news_numbers - wiki_numbers
                    # Simple filter to ignore minor differences (like 1 vs 2 digits if they are not years/critical data)
                    critical_mismatch = False
                    for num in mismatches:
                        # If the number is a year (e.g. 1990-2030) or a large value, it's critical
                        if (len(num) == 4 and num.isdigit()) or (len(num) > 1 and num != '1'):
                            # Double check if Wikipedia has a similar number
                            if not any(num in w_num or w_num in num for w_num in wiki_numbers):
                                critical_mismatch = True
                                mismatch_reason = f"Numerical conflict detected: Article claims '{num}' but source states '{', '.join(wiki_numbers)}'"
                                break
                    
                    if critical_mismatch:
                        status = "DISPUTED"
                        overall_support_score += 0.1  # Very low score for contradictions
                    else:
                        status = "VERIFIED"
                        overall_support_score += 1.0
                else:
                    if best_score > 0.38:
                        status = "VERIFIED"
                        overall_support_score += 1.0
                    else:
                        status = "WEAK SUPPORT"
                        overall_support_score += 0.6
                        
                verified_claims.append({
                    "claim": sentence_clean,
                    "supporting_evidence": best_match,
                    "similarity": round(best_score * 100, 1),
                    "status": status,
                    "mismatch_reason": mismatch_reason,
                    "entity": matched_entity,
                    "source_url": evidence[matched_entity]["url"]
                })
                logger.append(f"[{self.name}] Claim matched via {matched_entity} (Sim: {round(best_score*100,1)}%): Status -> {status}")
                if mismatch_reason:
                    logger.append(f"  - CONFLICT: {mismatch_reason}")
            
        # Calculate final fact score based on matches
        if comparisons_made == 0:
            fact_score = 50.0  # Neutral
            unverified_status = True
            logger.append(f"[{self.name}] No claims could be mapped to Wikipedia sources. Status remains unverified.")
        else:
            unverified_status = False
            fact_score = (overall_support_score / comparisons_made) * 100
            # Cap it between 10 and 95 (leave room for margin)
            fact_score = max(min(fact_score, 98.0), 10.0)
            logger.append(f"[{self.name}] Fact Verification Score: {round(fact_score,1)}/100 based on {comparisons_made} verified points.")
            
        return {
            "claims": verified_claims,
            "fact_score": round(fact_score, 1),
            "unverified_status": unverified_status
        }

class DecisionAgent:
    """Agent 5: Synthesizes linguistic and factual scores, and writes the final explanation."""
    def __init__(self):
        self.name = "Decision & Reasoning Agent"
        
    def run(self, title, text, linguistic_data, fact_data, api_key, logger):
        logger.append(f"[{self.name}] Analyzing combined inputs and generating final decision...")
        
        linguistic_score = linguistic_data["linguistic_score"]
        fact_score = fact_data["fact_score"]
        is_unverified = fact_data["unverified_status"]
        
        # Calculate weight: Fact verification carries 70% weight, linguistic quality carries 30%
        # If the facts are completely unverified (no reliable sources found), we label it UNVERIFIED
        # but adjust score based on linguistics.
        if is_unverified:
            # Let's say if it's unverified, confidence depends heavily on linguistic score, but status is "UNVERIFIED"
            final_score = (linguistic_score * 0.4) + (50 * 0.6)  # Assume a neutral 50 for facts
            confidence = final_score
            classification = "UNVERIFIED"
        else:
            # Check if there are disputed claims. If so, apply heavy weight penalty to FAKE
            disputed_count = sum(1 for c in fact_data["claims"] if c["status"] == "DISPUTED")
            
            final_score = (fact_score * 0.7) + (linguistic_score * 0.3)
            
            # Penalize heavily if there are active factual disputes
            if disputed_count > 0:
                penalty = min(disputed_count * 15, 40)
                final_score = max(final_score - penalty, 10.0)
                logger.append(f"[{self.name}] Penalized final score by -{penalty} due to {disputed_count} disputed factual claims.")
                
            if final_score >= 70:
                classification = "REAL"
                confidence = final_score
            elif final_score >= 40:
                classification = "POTENTIALLY MISLEADING"
                confidence = 100 - abs(final_score - 50) * 2  # Adjust confidence around the middle
                confidence = max(min(confidence, 90.0), 50.0)
            else:
                classification = "FAKE"
                confidence = 100 - final_score  # High confidence if score is extremely low
                confidence = max(min(confidence, 99.0), 60.0)
                
        # round numbers
        final_score = round(final_score, 1)
        confidence = round(confidence, 1)
        
        logger.append(f"[{self.name}] Classification: {classification} (Confidence: {confidence}%)")
        
        explanation = ""
        # Check if user provided an API key to call LLM for explaining
        if api_key:
            logger.append(f"[{self.name}] Calling OpenAI LLM API to write explainable output report...")
            explanation = self.call_llm_explanation(title, text, classification, confidence, linguistic_data, fact_data, api_key)
            if not explanation:
                logger.append(f"[{self.name}] LLM call failed. Falling back to local reasoning system.")
                explanation = self.generate_local_explanation(classification, confidence, linguistic_data, fact_data)
        else:
            logger.append(f"[{self.name}] No API key provided. Using local template-based reasoning engine.")
            explanation = self.generate_local_explanation(classification, confidence, linguistic_data, fact_data)
            
        return {
            "classification": classification,
            "confidence": confidence,
            "final_score": final_score,
            "explanation": explanation
        }
        
    def generate_local_explanation(self, classification, confidence, linguistic_data, fact_data):
        # Deterministic but high-quality report generation
        penalties = linguistic_data["penalties"]
        claims = fact_data["claims"]
        
        verified_count = sum(1 for c in claims if c["status"] == "VERIFIED")
        disputed_count = sum(1 for c in claims if c["status"] == "DISPUTED")
        weak_count = sum(1 for c in claims if c["status"] == "WEAK SUPPORT")
        
        paragraphs = []
        
        if classification == "REAL":
            paragraphs.append(
                f"### Analysis Overview\n"
                f"The system has classified this article as **REAL** with a confidence score of **{confidence}%**. "
                f"Our multi-agent verification system cross-referenced key claims against public knowledge bases "
                f"and found strong factual alignment with zero major contradictions."
            )
            
            fact_desc = f"Out of the claims analyzed, {verified_count} were directly verified by Wikipedia records"
            if weak_count > 0:
                fact_desc += f" and {weak_count} claims showed moderate semantic alignment"
            fact_desc += ". This strong factual backing suggests a highly credible report."
            paragraphs.append(f"### Fact-Verification Synthesis\n{fact_desc}")
            
            if linguistic_data["linguistic_score"] >= 80:
                paragraphs.append(
                    "### Linguistic Quality\n"
                    "The language structure is professional, objective, and neutral. "
                    "There are no indicators of clickbait, sensational vocabulary, or emotional manipulation, "
                    "which is typical of standard objective journalism."
                )
            else:
                paragraphs.append(
                    "### Linguistic Quality\n"
                    "While the facts align with verified sources, the writing contains some stylistic elements "
                    "that are slightly subjective or sensational. Examples include: " + 
                    "; ".join([p.split(" [")[0] for p in penalties[:2]]) + "."
                )
                
        elif classification == "FAKE":
            paragraphs.append(
                f"### Analysis Overview\n"
                f"The system has classified this article as **FAKE** with a confidence score of **{confidence}%**. "
                f"This decision was triggered by a high level of factual contradictions and/or severe clickbait markers "
                f"that are characteristic of misinformation campaigns."
            )
            
            if disputed_count > 0:
                disputed_details = []
                for c in claims:
                    if c["status"] == "DISPUTED" and c["mismatch_reason"]:
                        disputed_details.append(f"**Claim**: \"{c['claim'][:80]}...\" — *{c['mismatch_reason']}*")
                
                paragraphs.append(
                    "### Fact-Verification Synthesis\n"
                    f"Our agents discovered **{disputed_count} direct factual contradictions** against historical records:\n\n" + 
                    "\n".join([f"- {d}" for d in disputed_details[:3]])
                )
            else:
                paragraphs.append(
                    "### Fact-Verification Synthesis\n"
                    "No direct verification support could be established for the claims made in this text. "
                    "The core narrative is entirely unsupported by verified encyclopedic database records, "
                    "strongly pointing to an fabricated story."
                )
                
            if penalties:
                paragraphs.append(
                    "### Linguistic Anomalies & Clickbait Indicators\n"
                    "The text displays classic linguistic manipulation triggers:\n" + 
                    "\n".join([f"- {p}" for p in penalties[:3]])
                )
                
        elif classification == "POTENTIALLY MISLEADING":
            paragraphs.append(
                f"### Analysis Overview\n"
                f"The system has classified this article as **POTENTIALLY MISLEADING** with a confidence score of **{confidence}%**. "
                f"This category represents stories that mix verified factual events with exaggerated claims, "
                f"unsupported context, or emotionally charged headlines."
            )
            
            paragraphs.append(
                f"### Fact-Verification Synthesis\n"
                f"Our analysis indicates a hybrid factual landscape. While {verified_count} claim(s) matched historical facts, "
                f"we identified {disputed_count} disputed claim(s) and {weak_count} claim(s) lacking clear supporting references. "
                f"This suggests the article takes a real event but distorts critical details (such as dates, costs, or statistics)."
            )
            
            if penalties:
                paragraphs.append(
                    "### Linguistic & Bias Assessment\n"
                    "The article employs persuasive or biased linguistic techniques to sway the reader's opinion:\n" + 
                    "\n".join([f"- {p}" for p in penalties[:3]])
                )
                
        else:  # UNVERIFIED
            paragraphs.append(
                f"### Analysis Overview\n"
                f"The system has designated this article as **UNVERIFIED** with a confidence score of **{confidence}%**. "
                f"Our verification agents were unable to find credible, matching records for the entities mentioned "
                f"in our databases or public portals."
            )
            
            paragraphs.append(
                "### Fact-Verification Synthesis\n"
                "Because the entities extracted from the article (e.g. newer names, localized incidents, or highly obscure topics) "
                "do not exist in standard Wikipedia databases, we cannot confirm nor deny the facts. "
                "Readers are advised to check local local news outlets or official governmental portals."
            )
            
            if penalties:
                paragraphs.append(
                    "### Style & Readability Assessment\n"
                    "Although facts remain unverified, our linguistic analysis detected the following stylistic markers:\n" + 
                    "\n".join([f"- {p}" for p in penalties[:2]])
                )
            else:
                paragraphs.append(
                    "### Style & Readability Assessment\n"
                    "Linguistic indicators appear standard, structured, and objective. "
                    "The news is written in an informative tone, but remains unverified due to the lack of external records."
                )
                
        return "\n\n".join(paragraphs)

    def call_llm_explanation(self, title, text, classification, confidence, linguistic_data, fact_data, api_key):
        # Call OpenAI Chat Completion API via raw requests.post to avoid SDK version issues
        url = "https://api.openai.com/v1/chat/completions"
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}"
        }
        
        # Build prompt listing the results from other agents
        prompt = f"""
You are the Decision & Reasoning Agent in a Fake News Detection System.
A news article has been analyzed by prior agents:

Title: {title}
Article Excerpt: {text[:800]}...

Linguistic Analysis results:
- Linguistic Credibility Score: {linguistic_data['linguistic_score']}/100
- Clickbait Ratio: {linguistic_data['clickbait_ratio']}
- Caps Ratio: {linguistic_data['caps_ratio']}
- Emotional Ratio: {linguistic_data['emotional_ratio']}
- Style Anomalies: {linguistic_data['penalties']}

Fact Verification results:
- Fact Score: {fact_data['fact_score']}/100
- Claims Verified: {[{'claim': c['claim'][:60], 'status': c['status'], 'evidence_matched': c['supporting_evidence'][:80]} for c in fact_data['claims']]}

Final Classification decided by the system:
Classification: {classification}
Confidence: {confidence}%

Generate an elegant, professional, and explainable output report in markdown format justifying this classification.
Include three distinct sections:
1. **Analysis Overview**: Summarize the system's finding, explaining the main reasons for the {classification} rating.
2. **Fact-Verification Synthesis**: Synthesize how the claims in the article match or contradict the Wikipedia facts, highlighting any specific numeric or historical discrepancies.
3. **Linguistic & Tone Assessment**: Critique the writing style, sensationalism, and use of clickbait tags.

Make it sound highly intelligent, objective, and structured.
"""
        
        payload = {
            "model": "gpt-4o-mini",
            "messages": [
                {"role": "system", "content": "You are a helpful AI assistant explaining fake news analysis findings."},
                {"role": "user", "content": prompt}
            ],
            "temperature": 0.3,
            "max_tokens": 700
        }
        
        try:
            res = requests.post(url, json=payload, headers=headers, timeout=15)
            if res.status_code == 200:
                data = res.json()
                return data["choices"][0]["message"]["content"]
            else:
                return f"Error from LLM API: Status {res.status_code} - {res.text}"
        except Exception as e:
            return f"Exception while invoking LLM API: {str(e)}"

class AgentOrchestrator:
    """The orchestrator agent coordinating the entire analysis workflow and gathering logs."""
    def __init__(self):
        self.preprocessor = PreprocessingAgent()
        self.linguistic_analyzer = LinguisticAnalysisAgent()
        self.verifier = FactVerificationAgent()
        self.cross_referencer = CrossReferencingAgent()
        self.decision_maker = DecisionAgent()
        
    def analyze_article(self, title, text, api_key=None):
        logs = []
        logs.append("[Orchestrator] --- Starting Fake News Detection Agent Pipeline ---")
        
        # Step 1: Preprocessing & Entity Extraction
        pre_res = self.preprocessor.run(text, logs)
        
        # Step 2: Linguistic Analysis
        ling_res = self.linguistic_analyzer.run(text, title, logs)
        
        # Step 3: Fact Gathering (Wikipedia Research)
        evidence = self.verifier.run(pre_res["entities"], logs)
        
        # Step 4: Cross-Referencing
        cross_res = self.cross_referencer.run(pre_res["sentences"], evidence, logs)
        
        # Step 5: Decision & Explanation
        decision_res = self.decision_maker.run(title, text, ling_res, cross_res, api_key, logs)
        
        logs.append("[Orchestrator] --- Analysis Pipeline Completed Successfully ---")
        
        # Combine all results
        return {
            "classification": decision_res["classification"],
            "confidence": decision_res["confidence"],
            "final_score": decision_res["final_score"],
            "explanation": decision_res["explanation"],
            "linguistic_score": ling_res["linguistic_score"],
            "clickbait_ratio": round(ling_res["clickbait_ratio"] * 100, 2),
            "caps_ratio": round(ling_res["caps_ratio"] * 100, 2),
            "emotional_ratio": round(ling_res["emotional_ratio"] * 100, 2),
            "penalties": ling_res["penalties"],
            "fact_score": cross_res["fact_score"],
            "entities": pre_res["entities"],
            "claims": cross_res["claims"],
            "logs": logs,
            "sources": [{"entity": k, "title": v["source_title"], "url": v["url"]} for k, v in evidence.items()]
        }
