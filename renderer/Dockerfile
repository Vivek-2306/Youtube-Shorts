FROM node:22-bookworm-slim

# Chromium dependencies (from Remotion's Docker docs) + fonts
RUN apt-get update && apt-get install -y --no-install-recommends \
    libnss3 libdbus-1-3 libatk1.0-0 libgbm-dev libasound2 libxrandr2 \
    libxkbcommon-dev libxfixes3 libxcomposite1 libxdamage1 libatk-bridge2.0-0 \
    libpango-1.0-0 libcairo2 libcups2 ca-certificates \
    fonts-inter fonts-jetbrains-mono fonts-noto-color-emoji \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json ./
RUN npm install --no-audit --no-fund
# Download Chrome before copying the code, so a code change doesn't download it again (~96 MB)
RUN npx remotion browser ensure
COPY . .

EXPOSE 3000
CMD ["node", "server.js"]
