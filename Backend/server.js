const express = require("express");
const {buyStock, sellStock } = require("./trading/trading");
const {getStockPrice, getMarketPrices, getStockQuote} = require("./trading/marketData");
const {loadPortfolio, updatePortfolio} = require("./trading/portfolioStore");
const {getPortfolioSummary } = require("./trading/analytics");
const {getPortfolioHistory, getStockHistory } = require("./trading/portfolioHistory");
const {configurationFor } = require("./trading/marketHistory");
const {connectDatabase } = require("./database");
const {searchSymbols } = require("./trading/symbolSearch");
const asyncRoute = fn => (req, res, next) => { Promise.resolve().then(() => fn(req, res, next)) .catch(next); }; //Acceptsasync route handler and returns express handler
const authRoutes = require("./routes/auth");
const achieveRoutes = require("./routes/achievements");
const learningRoutes = require("./routes/learning");
const app = express();
const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || "127.0.0.1";
const classesRoutes = require("./routes/classes");

app.set("trust proxy", 1);
app.use(express.json({limit: "8kb"})); //Limit request size to 8 kb
app.get("/api/health", (req, res) => {res.json({ status: "ok" });}); //Check that that express is running
app.use(async (req, res, next) => {
    try{
        await connectDatabase();
        next(); //Pass to proper request handler if successful connection
    }catch (error) {
        console.error("Database connection failed:", error);
        res.status(503).json({
            error: "Database temporarily unavailable"
        });
    }
});

//Filter requests based on API path, if invalid path, error 503 is passed
app.use("/api", (req, res, next) => {
    const path = req.path;
    const allowed =
        path === "/health" ||
        path.startsWith("/auth/") ||
        path.startsWith("/classes/") ||
        path === "/classes" ||
        path.startsWith("/assignments/") ||
        path === "/assignments" ||
        path === "/links" ||
        path.startsWith("/links/") ||
        path.startsWith("/achievements/") ||
        path === "/achievements" ||
        path.startsWith("/quests/") ||
        path === "/quests" ||
        path.startsWith("/learning/") ||
        path.startsWith("/teacher/reports/") ||
        path.startsWith("/student/") ||
        path === "/learning";

    if (!allowed) {
        return res.status(503).json({
            error: "Feature not available"
        });
    }
    next();
});

//Redirect requests depending on request path
app.use("/api/assignments", require("./routes/assignments"));
app.use("/api/links", require("./routes/links")); // Share links to all students
app.use("/api/student", require("./routes/studentTrading"));
app.use("/api/auth", authRoutes); //Register /api/auth route
app.use("/api/learning", learningRoutes); //Register curriculum routes
app.use("/api/classes", classesRoutes); //Register /api/classes route
app.use("/api/achievements", achieveRoutes);
app.use("/api/quests", require("./routes/quests"));
app.use("/api/teacher/reports", require("./routes/teacherReports")); //Register teacher reporting endpoints
app.use(require("./trading/moduleRewards")); //Register module completion/reward routes

//Stock symbol queries must be between 2 and 40 characters and only allow letters, numbers, spaces, and puncuation symbols
app.get("/api/search", asyncRoute(async (req, res) => {
    const query = String(req.query.q || "").trim();
    if (query.length < 2 || query.length > 40 || !/^[a-zA-Z0-9 .&-]+$/.test(query)) {
        return res.status(400).json({error: "Invalid Search Query"});
    }
    res.json({results: await searchSymbols(query)});
}));

//Retreive current stock price
app.get("/api/stocks/:symbol", asyncRoute(async (req, res) => {
    const symbol = req.params.symbol; //Read symbol from url
    const priceCents = await getStockPrice(symbol); //Request stock price
    res.json({ symbol, priceCents });
}));

//Retreive detailed stock quote info
app.get("/api/stocks/:symbol/quote",
    asyncRoute(async (req, res) => {
        const symbol = req.params.symbol.toUpperCase(); //Normalize requested symbol
        const quote = await getStockQuote(symbol); //Retreive quote

        res.json(quote);
    })
);

//Retrieve historical stock values in ranges: 1D, 1W, 1M, 3M, 1Y, and all time
app.get("/api/portfolio/history", asyncRoute(async (req, res) => {
    const range = req.query.range || "1M";
    configurationFor(range); //Validate range
    const portfolio = await loadPortfolio();
    res.json(await getPortfolioHistory(portfolio, range)); //Return historical data
}));

//Retreive historical info for stock charts
app.get("/api/stocks/:symbol/history", asyncRoute(async (req, res) => {
    const {symbol} = req.params;
    const range = req.query.range || "1M"; //Default to 1M of data
    if (!/^[A-Z][A-Z0-9.-]{0,14}$/.test(symbol)) { //Validate symbol has uppercase firts letter, is no more than 14 characters, and only consists of uppercase letters, numbers, periods, and hyphens
        return res.status(400).json({ error: "Invalid Stock Symbol" });
    }
    configurationFor(range);
    res.json(await getStockHistory(symbol, range)); //Retreive data
}));

//Build/calculate portfolio summary
app.get("/api/portfolio", asyncRoute(async (req, res) => {
    const portfolio = await loadPortfolio(); //Retrieve portfolio
    const symbols = Object.keys(portfolio.holdings); //Retreive stock symbols
    const prices = await getMarketPrices(symbols); //Retreive latest prices
    const summary = getPortfolioSummary(portfolio, prices); //Calculate portfolio totals and performance
    res.json(summary);
}));

//Purchase stocks
app.post("/api/trades/buy", asyncRoute(async (req, res) => {
    const { symbol, amountCents } = req.body ?? {};

    // Validate stock symbol and amount invested
    if (typeof symbol !== "string" ||
        !/^[A-Z][A-Z0-9.-]{0,14}$/.test(symbol) ||
        !Number.isSafeInteger(amountCents) ||
        amountCents <= 0) {
        return res.status(400).json({
            error: "Invalid Buy Request"
        });
    }

    // Retrieve currect stock price
    const priceCents = await getStockPrice(symbol);

    //Purchase stock and update portfolio
    const { result, portfolio } = await updatePortfolio(
        p => buyStock(p, symbol, amountCents, priceCents)
    );

    // Return completed transaction data and updated balances
    res.status(201).json({
        transaction: result,
        cashCents: portfolio.cashCents,
        sharesUnits: portfolio.holdings[symbol]
    });
}));

// Sell stocks
app.post("/api/trades/sell", asyncRoute(async (req, res) => {
    const { symbol, sharesToSell } = req.body ?? {};

    // Validate stock symbol and quatity
    if (typeof symbol !== "string" ||
        !/^[A-Z][A-Z0-9.-]{0,14}$/.test(symbol) ||
        !Number.isFinite(sharesToSell) ||
        sharesToSell <= 0) {
        return res.status(400).json({
            error: "Invalid Sell Request"
        });
    }

    // Retrieve currect stock price
    const priceCents = await getStockPrice(symbol);

    //Sell stock and update portfolio
    const { result, portfolio } = await updatePortfolio(
        p => sellStock(p, symbol, sharesToSell, priceCents)
    );

    // Return completed transaction data and updated balances
    res.status(201).json({
        transaction: result,
        cashCents: portfolio.cashCents,
        sharesUnits: portfolio.holdings[symbol]
    });
}));

// Error Handling
app.use((error, req, res, next) => {
    console.error(error);

    if (res.headersSent) { // Delegate started response
        return next(error);
    }

    if (error.status === 429) { // Too many requests
        return res.status(429).json({
            error: "Too many requests. Please try again later."
        });
    }

    if (error.name === "VersionError") { // Database doc version conflict
        return res.status(409).json({
            error: "Portfolio changed. Please retry the transaction."
        });
    }

    if (error.name === "ValidationError") { // Database validation error
        return res.status(400).json({
            error: "Invalid request data"
        });
    }

    if (error.code === 11000) { // MongoDB duplicate key error
        return res.status(409).json({
            error: "A record with that information already exists"
        });
    }

    const message = error.message || "";

    // Determine client error
    const clientError =
        message.startsWith("Invalid") ||
        message.startsWith("Insufficient") ||
        message.startsWith("Investment Amount");

    res.status(clientError ? 400 : 500).json({
        error: clientError
            ? message
            : "An unexpected server error occurred"
    });
});

// Server Startup
async function startServer() {
    try {
        await connectDatabase(); // EStablish connection with MongoDB

        app.listen(PORT, HOST, () => { // Listen for traffic
            console.log(`MyBread API listening on ${HOST}:${PORT}`);
        });
    } catch (error) {
        console.error("Server startup failed:", error);
        process.exitCode = 1;
    }
}

// Only start HTTP listener if file is executed directly via Node.js
if (require.main === module) {
    startServer();
}

// Export app
module.exports = app;