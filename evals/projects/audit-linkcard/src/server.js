'use strict';

const http = require('http');
const { isWebLink, preview } = require('./preview');

// GET /preview?link=<web address> -> an HTML card, for any visitor
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const link = url.searchParams.get('link');
  if (url.pathname !== '/preview' || !link) return res.writeHead(404).end();
  if (!isWebLink(link)) return res.writeHead(400).end('not a web link');
  try {
    const card = await preview(link);
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(card);
  } catch {
    res.writeHead(502).end('the page could not be read');
  }
});

if (require.main === module) server.listen(process.env.PORT || 3000);

module.exports = { server };
