FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY server.py build.py ./
COPY content ./content
COPY templates ./templates
COPY public ./public
ENV PORT=8000 DATA_DIR=/data
EXPOSE 8000
CMD ["python", "server.py"]
