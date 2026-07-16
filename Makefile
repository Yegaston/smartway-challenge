SHELL := /bin/bash

BACKEND_DIR   := backend
FRONTEND_DIR  := frontend
E2E_DIR       := e2e
SHARED_DIR    := shared

.DEFAULT_GOAL := help

.PHONY: help
help: ## list available targets
	@awk 'BEGIN {FS = ":.*## "; printf "\033[36m%-14s\033[0m %s\n\n", "TARGET", "DESCRIPTION"} \
	     /^[a-zA-Z_-]+:.*## / {printf "  \033[36m%-12s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)

# ---------------------------------------------------------------------------
# install
# ---------------------------------------------------------------------------

.PHONY: install
install: install-shared install-backend install-frontend install-e2e ## install deps in all workspaces

.PHONY: install-shared
install-shared: build-shared ## compile shared TypeScript types (no package.json)

.PHONY: install-backend
install-backend: ## install backend dependencies
	cd $(BACKEND_DIR) && npm install --no-audit --no-fund

.PHONY: install-frontend
install-frontend: ## install frontend dependencies
	cd $(FRONTEND_DIR) && npm install --no-audit --no-fund

.PHONY: install-e2e
install-e2e: ## install e2e dependencies
	cd $(E2E_DIR) && npm install --no-audit --no-fund

# ---------------------------------------------------------------------------
# dev — the single command to run the project
# ---------------------------------------------------------------------------

.PHONY: dev
dev: ## run backend (3001) + frontend (3000) together
	@if [ ! -d "$(BACKEND_DIR)/node_modules" ] || [ ! -d "$(FRONTEND_DIR)/node_modules" ]; then \
		echo ">> first run: installing dependencies..."; \
		$(MAKE) --no-print-directory install; \
	fi
	$(MAKE) -j2 --no-print-directory dev-backend dev-frontend

.PHONY: dev-backend
dev-backend: ## run backend only (nest start --watch)
	cd $(BACKEND_DIR) && npm run start:dev

.PHONY: dev-frontend
dev-frontend: ## run frontend only (next dev)
	cd $(FRONTEND_DIR) && npm run dev

# ---------------------------------------------------------------------------
# build
# ---------------------------------------------------------------------------

.PHONY: build
build: build-backend build-frontend ## build shared, backend, and frontend

.PHONY: build-shared
build-shared: ## compile shared TypeScript to .js + .d.ts
	cd $(SHARED_DIR) && npx --yes -p typescript@5 tsc types.ts \
		--declaration --target ES2022 --module commonjs --esModuleInterop --outDir .

.PHONY: build-backend
build-backend: build-shared ## build backend (nest build)
	cd $(BACKEND_DIR) && npm run build

.PHONY: build-frontend
build-frontend: build-shared ## build frontend (next build)
	cd $(FRONTEND_DIR) && npm run build

# ---------------------------------------------------------------------------
# test
# ---------------------------------------------------------------------------

.PHONY: test
test: ## run backend tests + frontend typecheck
	$(MAKE) -j2 --no-print-directory test-backend test-frontend

.PHONY: test-backend
test-backend: ## run backend jest tests
	cd $(BACKEND_DIR) && npm test

.PHONY: test-frontend
test-frontend: ## run frontend typecheck
	cd $(FRONTEND_DIR) && npm run typecheck

# ---------------------------------------------------------------------------
# e2e — Playwright boots both servers via its own webServer config
# ---------------------------------------------------------------------------

.PHONY: e2e
e2e: install ## run Playwright e2e suite (boots backend + frontend)
	cd $(E2E_DIR) && npm test

# ---------------------------------------------------------------------------
# stop — kill stray dev processes on 3000/3001
# ---------------------------------------------------------------------------

.PHONY: stop
stop: ## kill any stray processes on ports 3000 and 3001
	@pids=$$(lsof -ti:3000,3001 2>/dev/null | tr '\n' ' '); \
	if [ -n "$$pids" ]; then \
		echo ">> killing $$pids"; \
		kill -9 $$pids 2>/dev/null || true; \
	else \
		echo ">> nothing running on 3000/3001"; \
	fi

# ---------------------------------------------------------------------------
# clean
# ---------------------------------------------------------------------------

.PHONY: clean
clean: ## remove build outputs and node_modules (run `make install` to restore)
	rm -rf $(BACKEND_DIR)/dist
	rm -rf $(FRONTEND_DIR)/.next
	rm -rf coverage playwright-report test-results .playwright data.sqlite
	rm -rf $(BACKEND_DIR)/node_modules
	rm -rf $(FRONTEND_DIR)/node_modules
	rm -rf $(E2E_DIR)/node_modules
	rm -rf $(SHARED_DIR)/node_modules
	rm -f  $(SHARED_DIR)/types.js $(SHARED_DIR)/types.js.map $(SHARED_DIR)/types.d.ts
