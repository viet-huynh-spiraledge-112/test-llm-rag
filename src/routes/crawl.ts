import { Router } from "express";

import { exportCrawlResultToCsv } from "../services/csvExporter";
import { cloudflareCrawlerService } from "../services/cloudflareCrawler";

interface CrawlRequestBody {
  url?: string;
}

interface CrawlStatusQuery {
  wait?: string;
}

export const crawlRouter = Router();

crawlRouter.post("/crawl", async (req, res, next) => {
  try {
    const { url } = req.body as CrawlRequestBody;

    if (!url || typeof url !== "string") {
      return res.status(400).json({
        error: "Request body must include a valid url string.",
      });
    }

    const crawlJob = await cloudflareCrawlerService.startCrawl({ url });
    return res.status(202).json({ jobId: crawlJob.jobId });
  } catch (error) {
    return next(error);
  }
});

crawlRouter.get("/crawl/:jobId", async (req, res, next) => {
  try {
    const { jobId } = req.params;
    const { wait } = req.query as CrawlStatusQuery;
    const crawlStatus = wait === "true"
      ? await cloudflareCrawlerService.waitForCompletion(jobId)
      : await cloudflareCrawlerService.getCrawlStatus(jobId);

    return res.json({
      jobId: crawlStatus.jobId,
      status: crawlStatus.status,
      result: crawlStatus.result,
    });
  } catch (error) {
    return next(error);
  }
});

crawlRouter.post("/crawl/export", async (req, res, next) => {
  try {
    const { url } = req.body as CrawlRequestBody;

    if (!url || typeof url !== "string") {
      return res.status(400).json({
        error: "Request body must include a valid url string.",
      });
    }

    const crawlJob = await cloudflareCrawlerService.startCrawl({ url });
    const crawlStatus = await cloudflareCrawlerService.waitForCompletion(crawlJob.jobId);
    const exportResult = await exportCrawlResultToCsv({
      jobId: crawlStatus.jobId,
      sourceUrl: url,
      status: crawlStatus.status,
      result: crawlStatus.result,
    });

    return res.status(201).json({
      jobId: crawlStatus.jobId,
      status: crawlStatus.status,
      csvFileName: exportResult.fileName,
      csvPath: exportResult.filePath,
      downloadUrl: `/exports/${exportResult.fileName}`,
    });
  } catch (error) {
    return next(error);
  }
});
