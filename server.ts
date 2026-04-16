import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { chromium } from "playwright-core";
import multer from "multer";
import pdf from "pdf-parse";
import mammoth from "mammoth";

async function startServer() {
  const app = express();
  const PORT = 3000;

  const upload = multer({ storage: multer.memoryStorage() });

  app.use(express.json());

  // API: Parse Resume File
  app.post("/api/extract-text", upload.single('resume'), async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    try {
      let text = "";
      if (req.file.mimetype === "application/pdf") {
        const data = await pdf(req.file.buffer);
        text = data.text;
      } else if (
        req.file.mimetype === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
        req.file.mimetype === "application/msword"
      ) {
        const result = await mammoth.extractRawText({ buffer: req.file.buffer });
        text = result.value;
      } else {
        return res.status(400).json({ error: "Unsupported file type. Please upload PDF or DOCX." });
      }

      res.json({ text });
    } catch (error) {
      console.error("Extraction error:", error);
      res.status(500).json({ error: "Failed to extract text from resume" });
    }
  });

  // API: Resolve TinyURL
  app.post("/api/resolve-url", async (req, res) => {
    const { url } = req.body;
    try {
      const response = await fetch(url, { method: 'HEAD', redirect: 'follow' });
      res.json({ finalUrl: response.url });
    } catch (error) {
      res.status(500).json({ error: "Failed to resolve URL" });
    }
  });

  // API: Scrape Job Description
  app.post("/api/scrape-job", async (req, res) => {
    const { url } = req.body;
    let browser;
    try {
      browser = await chromium.launch();
      const page = await browser.newPage();
      
      // Use stealth-like headers
      await page.setExtraHTTPHeaders({
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      });

      await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
      
      // Basic extraction logic - can be refined
      const content = await page.evaluate(() => {
        // Try to find common JD containers
        const selectors = ['#jobDescriptionText', '.description', '.job-description', 'article', 'main'];
        for (const selector of selectors) {
          const el = document.querySelector(selector);
          if (el) return (el as HTMLElement).innerText;
        }
        return document.body.innerText;
      });

      const isEasyApply = await page.evaluate(() => {
        const text = document.body.innerText.toLowerCase();
        return text.includes('easy apply') || !!document.querySelector('button[aria-label*="Easy Apply"]');
      });

      res.json({ content, isEasyApply });
    } catch (error) {
      console.error("Scrape error:", error);
      res.status(500).json({ error: "Failed to scrape job" });
    } finally {
      if (browser) await browser.close();
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
