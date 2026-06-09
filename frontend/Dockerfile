FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
# Run install with legacy-peer-deps to ignore React 19 warnings
RUN npm install --legacy-peer-deps

COPY . .

# Set environment variables for build time
ENV NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
ENV PORT=3000

# Disable telemetry and build the application
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV NEXT_TELEMETRY_DISABLED=1

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public

EXPOSE 3000
CMD ["npm", "run", "start"]
