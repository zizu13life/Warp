FROM mcr.microsoft.com/playwright:v1.63.0-noble
WORKDIR /opt/e2e
RUN apt-get update && apt-get install -y --no-install-recommends libnss3-tools \
    && rm -rf /var/lib/apt/lists/* \
    && npm install --no-save playwright@1.63.0 pngjs@7.0.0 jsqr@1.4.0
COPY browser.cjs .
CMD ["sh", "-ec", "mkdir -p ~/.pki/nssdb; certutil -N --empty-password -d sql:$HOME/.pki/nssdb; certutil -A -d sql:$HOME/.pki/nssdb -n ffast-home-ca -t C,, -i /tmp/test-ca.crt; node browser.cjs"]
