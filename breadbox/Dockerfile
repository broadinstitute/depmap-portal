# Using Debian Trixie with Python 3.13 via pyenv
FROM debian:trixie

# Set environment to non-interactive
ENV DEBIAN_FRONTEND=noninteractive

# Install dependencies for pyenv and Python builds
RUN apt-get update && apt-get install -y \
    curl \
    git \
    build-essential \
    libssl-dev \
    zlib1g-dev \
    libbz2-dev \
    libreadline-dev \
    libsqlite3-dev \
    libffi-dev \
    liblzma-dev \
    libatomic1 \
    && apt-get upgrade -y \
    && rm -rf /var/lib/apt/lists/*

# POST /temp/plot-data runs a self-contained Node bundle (no npm or node packages needed).
# It needs the global fetch/Headers/FormData of Node >= 18.
# We copy just the official node binary instead of installing debian's nodejs package, which
# drags in node-undici, node-minimatch, etc. as separate packages that keep getting flagged by
# the vulnerability scanner. The 24 tag floats to the latest 24.x patch on each build.
COPY --from=node:24-trixie-slim /usr/local/bin/node /usr/local/bin/node
RUN node --version && node -e 'const major = +process.versions.node.split(".")[0]; if (major < 18) { console.error("Node >= 18 is required, found " + process.version); process.exit(1); }'

# Install pyenv
ENV PYENV_ROOT=/root/.pyenv
ENV PATH=$PYENV_ROOT/shims:$PYENV_ROOT/bin:$PATH
RUN curl https://pyenv.run | bash

# Install Python 3.13.5 via pyenv
ENV PYTHON_VERSION=3.13.5
RUN pyenv install ${PYTHON_VERSION} && \
    pyenv global ${PYTHON_VERSION} && \
    pyenv rehash

# Poetry runs from the pyenv Python, but Breadbox gets its own venv. Breadbox depends on
# virtualenv (via pre-commit) at a different version than Poetry does, so installing Breadbox
# into Poetry's environment would replace Poetry's virtualenv mid-install and break it.
# Done before copying the source so these layers stay cached across commits.
RUN pip install --no-cache-dir poetry==2.2.1 && python -m venv /opt/breadbox
ENV VIRTUAL_ENV=/opt/breadbox
ENV PATH=$VIRTUAL_ENV/bin:$PATH

# Create the installation directory
RUN mkdir -p /install/breadbox

# Copy in a file containing the git SHA (created in build-docker-image.sh) 
COPY git-sha /install/git-sha

# Copy files:
COPY . /install/breadbox
WORKDIR /install/breadbox

# The plot-data bundle is gitignored build output (`yarn build:embed`, run by
# build-docker-image.sh). Without it, POST /temp/plot-data could only ever answer 500.
RUN test -f /install/breadbox/breadbox/static/plot-data/plot-data.js || \
    (echo "breadbox/static/plot-data/plot-data.js is missing: run 'yarn build:embed' in frontend/ before building the image" >&2; exit 1)

# Installs into $VIRTUAL_ENV, whose bin/ is on PATH (python, uvicorn, celery, pypatch-and-run, ...)
RUN poetry install
