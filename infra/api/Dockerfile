FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONPATH=/app/src

WORKDIR /app

# Install system dependencies for lxml, rasterio and other packages
RUN apt-get update && apt-get install -y --no-install-recommends \
    libxml2-dev libxslt1-dev libexpat1 \
    && rm -rf /var/lib/apt/lists/*

COPY apps/api /app

RUN pip install --no-cache-dir /app

EXPOSE 8000

CMD ["uvicorn", "agrodigital.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]
