.PHONY: help install reinstall clean lint format build test package deploy restart-wox dev

PLUGIN_NAME := wox-plugin-ocr

DIST_DIR := dist
SRC_DIR := src
ESLINT := pnpm exec eslint
PRETTIER := pnpm exec prettier
JEST := pnpm exec jest
NCC := pnpm exec ncc
BABEL := pnpm exec babel
NODEMON := pnpm exec nodemon
POWERSHELL := powershell -NoProfile -ExecutionPolicy Bypass -Command

help:
	@echo "Available commands:"
	@echo "  make install  - Install project dependencies"
	@echo "  make reinstall - Reinstall project dependencies from scratch"
	@echo "  make clean    - Clean build directory"
	@echo "  make build    - Build project"
	@echo "  make deploy   - Build, install into ~/.wox/wox-user/plugins, restart Wox"
	@echo "  make restart-wox - Quit and relaunch Wox only"
	@echo "  make test     - Run tests"
	@echo "  make lint     - Run linter"
	@echo "  make format   - Format code"
	@echo "  make package  - Build and package plugin"

install:
	pnpm install

reinstall:
ifeq ($(OS),Windows_NT)
	$(POWERSHELL) "foreach ($$path in @('$(DIST_DIR)', 'node_modules')) { if (Test-Path $$path) { Remove-Item -Recurse -Force $$path } }"
else
	rm -rf $(DIST_DIR) ./node_modules
endif
	pnpm install

clean:
ifeq ($(OS),Windows_NT)
	$(POWERSHELL) "if (Test-Path '$(DIST_DIR)') { Remove-Item -Recurse -Force '$(DIST_DIR)' }"
else
	rm -rf $(DIST_DIR)
endif

dev:
	$(NODEMON) --watch $(SRC_DIR) --watch images --watch assets --watch plugin.json --ext json,ts,js,mjs,png,swift --exec "$(MAKE) build"

lint:
	$(ESLINT) $(SRC_DIR)

format:
	$(PRETTIER) --write "$(SRC_DIR)/**/*" "**/*.json" README.md

build: lint format
ifeq ($(OS),Windows_NT)
	$(POWERSHELL) "if (Test-Path '$(DIST_DIR)') { Remove-Item -Recurse -Force '$(DIST_DIR)' }"
else
	rm -rf $(DIST_DIR)
endif
	$(NCC) build $(SRC_DIR)/index.ts -o $(DIST_DIR)
	$(BABEL) $(DIST_DIR) --out-dir $(DIST_DIR)
ifeq ($(OS),Windows_NT)
	$(POWERSHELL) "Copy-Item 'images' -Destination '$(DIST_DIR)' -Recurse; Copy-Item 'assets' -Destination '$(DIST_DIR)' -Recurse; Copy-Item 'plugin.json' -Destination '$(DIST_DIR)'"
else
	cp -r images assets $(DIST_DIR)
	cp plugin.json $(DIST_DIR)
endif

test:
	$(JEST)

# Build → copy into Wox user plugins → restart Wox.
deploy:
ifeq ($(OS),Windows_NT)
	$(POWERSHELL) "& '$(CURDIR)/scripts/install-local.ps1'"
else
	./scripts/install-local.sh
endif

restart-wox:
ifeq ($(OS),Windows_NT)
	@echo "Quit and start Wox manually on Windows."
else
	./scripts/restart-wox.sh
endif

package: build
ifeq ($(OS),Windows_NT)
	$(POWERSHELL) "if (Test-Path 'wox.plugin.$(PLUGIN_NAME).zip') { Remove-Item -Force 'wox.plugin.$(PLUGIN_NAME).zip' }; if (Test-Path 'wox.plugin.$(PLUGIN_NAME).wox') { Remove-Item -Force 'wox.plugin.$(PLUGIN_NAME).wox' }; Compress-Archive -Path '$(DIST_DIR)\\*' -DestinationPath 'wox.plugin.$(PLUGIN_NAME).zip'; Move-Item 'wox.plugin.$(PLUGIN_NAME).zip' 'wox.plugin.$(PLUGIN_NAME).wox'"
else
	cd $(DIST_DIR) && zip -r ../wox.plugin.$(PLUGIN_NAME).wox .
endif
