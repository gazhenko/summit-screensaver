CXX ?= g++
CXXFLAGS ?= -O2 -Wall -Wextra
ASSETS = launch run.cjs feed.cjs xe.cjs activity.js activity.sql demo.js index.html player.js graphics.js lettering.js summit.js flight.js summit.css

.PHONY: all install uninstall check test clean
all: build/overlay $(addprefix build/,$(ASSETS))

build:
	mkdir -p $@

build/overlay: src/overlay.cpp | build
	$(CXX) -std=c++20 -fPIC $(CXXFLAGS) $< -o $@ $$(pkg-config --cflags --libs Qt6WebEngineWidgets) -lLayerShellQtInterface

build/%: src/% | build
	cp -p $< $@

test:
	node --test

check: all test
	@for file in build/*.js build/*.cjs; do /usr/bin/node --check "$$file" || exit 1; done
	bash -n build/launch
	./build/launch --check

install: all
	./deploy install

uninstall:
	./deploy uninstall

clean:
	rm -rf build
