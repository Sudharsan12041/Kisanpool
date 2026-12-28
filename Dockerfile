FROM node:24-bookworm-slim AS web
WORKDIR /build
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.13-slim
WORKDIR /app/backend
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/*.py ./
COPY frontend/src/crops.json /app/frontend/src/crops.json
COPY --from=web /build/dist /app/frontend/dist
CMD ["sh", "-c", "exec python -m uvicorn hosted:app --host 0.0.0.0 --port \"${PORT:-8000}\""]
