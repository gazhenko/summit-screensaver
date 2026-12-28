CXX ?= g++
CXXFLAGS ?= -O2 -Wall -Wextra
OMARCHY ?= $(if $(wildcard /usr/bin/omarchy-launch-screensaver),1,0)
VIEW = $(if $(filter 1,$(OMARCHY)),overlay,fullscreen)
ASSETS = launch run.cjs feed.cjs xe.cjs activity.js activity.sql demo.js index.html player.js graphics.js lettering.js summit.js flight.js summit.css

.PHONY: all install uninstall check test clean
all: build/$(VIEW) $(addprefix build/,$(ASSETS))

build:
	mkdir -p $@

build/overlay: HOST_FLAGS = -DSUMMIT_OMARCHY -lLayerShellQtInterface
build/overlay build/fullscreen: src/overlay.cpp | build
	$(CXX) -std=c++20 -fPIC $(CXXFLAGS) $< -o $@ $$(pkg-config --cflags --libs Qt6WebEngineWidgets) $(HOST_FLAGS) $(LDLIBS)

build/%: src/% | build
	cp -p $< $@

test:
	node --test

check: all test
	@for file in build/*.js build/*.cjs; do node --check "$$file" || exit 1; done
	bash -n build/launch
	./build/launch --check

install: all
	./deploy install

uninstall:
	./deploy uninstall

clean:
	rm -rf build
