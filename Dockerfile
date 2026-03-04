FROM node:22-alpine

WORKDIR /app

COPY index.html styles.css app.js server.js README.md ./
COPY data ./data

EXPOSE 8000

# Persist bookings written by server.js
VOLUME ["/app/data"]

ENV PORT=8000

CMD ["node", "server.js"]
