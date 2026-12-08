.DEFAULT_GOAL := help-front
ROOT_DIR ?= $(abspath $(dir $(lastword $(MAKEFILE_LIST)))/..)
FIREBASE_PROJECT_ID ?= my-cv-ai
FIREBASE ?= firebase

.PHONY: help-front install-front dev-front build-front generate-front preview-front deploy-hosting deploy-front

help-front:
	@echo "Comandos del frontend:"
	@echo "  install-front   Instalar dependencias con npm ci"
	@echo "  dev-front       Iniciar Nuxt en esta terminal"
	@echo "  build-front     Construir el frontend"
	@echo "  generate-front  Generar el sitio estatico para Hosting"
	@echo "  preview-front   Previsualizar la construccion de Nuxt"
	@echo "  deploy-hosting  Generar y desplegar Firebase Hosting"
	@echo "  dev-front usa el backend de produccion por defecto."
	@echo "Variables opcionales: FIREBASE_PROJECT_ID, NUXT_DEV_API_TARGET"

install-front:
	cd "$(ROOT_DIR)/front" && npm ci

dev-front:
	cd "$(ROOT_DIR)/front" && npm run dev

build-front:
	cd "$(ROOT_DIR)/front" && npm run build

generate-front:
	cd "$(ROOT_DIR)/front" && npm run generate

preview-front:
	cd "$(ROOT_DIR)/front" && npm run preview

deploy-hosting: generate-front
	cd "$(ROOT_DIR)" && $(FIREBASE) deploy --only hosting --project "$(FIREBASE_PROJECT_ID)"

deploy-front: deploy-hosting
