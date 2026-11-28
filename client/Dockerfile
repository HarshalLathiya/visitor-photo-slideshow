FROM node:20-alpine

WORKDIR /app

# Install dependencies
COPY package.json ./
RUN npm install

# Copy source code
COPY . .

EXPOSE 5173

# Vite needs --host to listen on all interfaces inside Docker
CMD ["npm", "run", "dev", "--", "--host"]