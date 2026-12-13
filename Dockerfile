# Stage 1: Build Frontend Single Page App
FROM node:24-alpine AS frontend-builder
WORKDIR /app/web
COPY web/package*.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

# Stage 2: Build Go Server
FROM golang:1.27-alpine AS backend-builder
WORKDIR /app
RUN apk add --no-cache git
COPY go.mod go.sum ./
RUN go mod download
COPY . ./
RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-w -s" -o /app/server ./cmd/server

# Stage 3: Minimal Production Image
FROM alpine:3.23
WORKDIR /app
RUN apk --no-cache add ca-certificates tzdata
COPY --from=backend-builder /app/server /app/server
COPY --from=frontend-builder /app/web/dist /app/web/dist
ENV WEB_ROOT=/app/web/dist
USER 65532:65532

EXPOSE 8080
ENTRYPOINT ["/app/server"]
