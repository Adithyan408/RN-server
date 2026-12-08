# Stage 1: Build TypeScript server
FROM node:22-alpine AS builder

WORKDIR /app

# Copy lockfile and manifest for reproducible install
COPY package.json package-lock.json ./

# Install all dependencies (including TypeScript for build; legacy-peer-deps for multer-storage-cloudinary peer range)
RUN npm ci --legacy-peer-deps

# Copy only TypeScript config and application source
COPY tsconfig.json ./
COPY src ./src

# Typecheck and compile to dist/
RUN npm run typecheck && npm run build


# Stage 2: Production runtime
FROM node:22-alpine AS production

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

# Copy manifest and lockfile
COPY package.json package-lock.json ./

# Install production dependencies only and clear npm cache
RUN npm ci --omit=dev --legacy-peer-deps && npm cache clean --force

# Copy compiled output from builder
COPY --from=builder /app/dist ./dist

# Ensure writable directory exists for runtime invoice PDF generation
RUN mkdir -p /app/invoices && chown -R node:node /app

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/server.js"]
