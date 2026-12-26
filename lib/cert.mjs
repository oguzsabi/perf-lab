// Browsers speak HTTP/2 only over HTTPS, so the HTTP/2 tab needs a certificate. It is made on this
// computer at the first start, stays in .cert/, and is not trusted by anything: Chrome warns once.
import { execFileSync } from 'node:child_process';
import { X509Certificate } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { chmodSync, existsSync, mkdirSync, readFileSync } from 'node:fs';

const dir = fileURLToPath(new URL('../.cert/', import.meta.url));
const key = `${dir}key.pem`, cert = `${dir}cert.pem`;

export function certificate() {
  const usable = existsSync(key) && existsSync(cert) && new Date(new X509Certificate(readFileSync(cert)).validTo) > new Date();
  if (!usable) {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    try {
      execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '365', '-subj', '/CN=localhost',
        '-addext', 'subjectAltName=DNS:localhost', '-keyout', key, '-out', cert], { stdio: 'pipe' });
      chmodSync(key, 0o600);
    } catch (error) {
      console.error(`No certificate, so the HTTP/2 tab will not work: ${error.message.split('\n')[0]}`);
      return null;
    }
  }
  return { key: readFileSync(key), cert: readFileSync(cert) };
}
