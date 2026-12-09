FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    DATA_DIR=/data \
    DOWNLOAD_ROOT=/downloads \
    PORT=8080

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app/ .

RUN mkdir -p /data /downloads && chown -R 1000:1000 /data /downloads
USER 1000:1000

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8080/api/config')" || exit 1
CMD ["python", "app.py"]
