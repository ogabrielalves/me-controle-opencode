import os

# Env vars fictícias para não quebrar os imports dos módulos
os.environ.setdefault("GROQ_API_KEY", "dummy-key-for-tests")
os.environ.setdefault("TELEGRAM_TOKEN", "dummy-token-for-tests")
os.environ.setdefault("DATABASE_URL", "postgresql://dummy/test")
