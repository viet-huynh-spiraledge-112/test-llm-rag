const targetUrl = process.argv[2];
const shouldExportCsv = process.argv.includes("--csv");

if (!targetUrl) {
  console.error("Usage: npm run crawl:test -- <url> [--csv]");
  process.exit(1);
}

const run = async (): Promise<void> => {
  const { cloudflareCrawlerService } = await import("./services/cloudflareCrawler");
  const { exportCrawlResultToCsv } = await import("./services/csvExporter");
  const crawlJob = await cloudflareCrawlerService.startCrawl({ url: targetUrl });
  console.info("Started crawl job", { jobId: crawlJob.jobId, url: targetUrl });

  const result = await cloudflareCrawlerService.waitForCompletion(crawlJob.jobId);
  if (shouldExportCsv) {
    const exportResult = await exportCrawlResultToCsv({
      jobId: result.jobId,
      sourceUrl: targetUrl,
      status: result.status,
      result: result.result,
    });
    console.info("CSV exported", exportResult);
  }
  console.log(JSON.stringify(result, null, 2));
};

run().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown CLI error.";
  console.error(message);
  process.exit(1);
});
