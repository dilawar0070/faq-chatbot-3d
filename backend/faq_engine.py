import os
import json
import string
import re
import numpy as np
import nltk

def download_nltk_resources():
    """Download required NLTK resources automatically and quietly."""
    resources = {
        'tokenizers/punkt': 'punkt',
        'tokenizers/punkt_tab': 'punkt_tab',
        'corpora/stopwords': 'stopwords',
        'corpora/wordnet': 'wordnet'
    }
    for path, name in resources.items():
        try:
            nltk.data.find(path)
        except LookupError:
            nltk.download(name, quiet=True)

# Ensure resources are downloaded
download_nltk_resources()

from nltk.corpus import stopwords
from nltk.tokenize import word_tokenize
from nltk.stem import WordNetLemmatizer
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

class FAQEngine:
    def __init__(self, faqs_path: str):
        self.faqs_path = faqs_path
        self.lemmatizer = WordNetLemmatizer()
        self.stop_words = set(stopwords.words('english'))
        
        # Load FAQ data
        if not os.path.exists(faqs_path):
            raise FileNotFoundError(f"FAQs file not found at {faqs_path}")
            
        with open(faqs_path, 'r', encoding='utf-8') as f:
            self.faqs = json.load(f)
            
        # Fit vectorizer
        self.vectorizer = TfidfVectorizer()
        self.prepare_documents()

    def clean_text(self, text: str) -> str:
        """Clean input text: lowercase, remove punctuation, tokenize, stopword removal, and lemmatization."""
        # Convert to lowercase
        text = text.lower()
        # Remove non-alphanumeric characters but keep spaces
        text = re.sub(r'[^a-zA-Z0-9\s]', '', text)
        # Tokenize
        tokens = word_tokenize(text)
        # Remove stopwords and lemmatize
        cleaned_tokens = [
            self.lemmatizer.lemmatize(token)
            for token in tokens
            if token not in self.stop_words
        ]
        return " ".join(cleaned_tokens)

    def prepare_documents(self):
        """Prepare the document corpus and fit the TF-IDF vectorizer."""
        self.corpus = []
        for faq in self.faqs:
            # Combine question, category, and tags to create a rich document
            combined = faq['question'] + " " + faq['category'] + " " + " ".join(faq['tags'])
            cleaned = self.clean_text(combined)
            # Fallback to raw combined text if cleaning strips everything
            if not cleaned.strip():
                cleaned = combined.lower()
            self.corpus.append(cleaned)
            
        # Fit-transform the corpus
        self.tfidf_matrix = self.vectorizer.fit_transform(self.corpus)

    def query(self, user_question: str, threshold: float = 0.25):
        """Query the FAQ engine and return the best match if above threshold."""
        cleaned_query = self.clean_text(user_question)
        if not cleaned_query.strip():
            return None, 0.0
            
        # Transform the query using the fitted TF-IDF
        query_vector = self.vectorizer.transform([cleaned_query])
        
        # Calculate cosine similarities
        similarities = cosine_similarity(query_vector, self.tfidf_matrix).flatten()
        
        # Get index of the best match
        best_idx = int(np.argmax(similarities))
        best_score = float(similarities[best_idx])
        
        if best_score >= threshold:
            return self.faqs[best_idx], best_score
        return None, best_score
