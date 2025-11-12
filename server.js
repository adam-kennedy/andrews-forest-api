const express = require('express');
const sql = require('mssql');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(express.json());
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || '*',
  methods: ['GET', 'POST'],
  credentials: true
}));

// Database configuration for OSU SQL Server
const dbConfig = {
  server: process.env.DB_SERVER,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  options: {
    encrypt: true, // Use encryption for Azure/cloud SQL
    trustServerCertificate: true, // Trust self-signed certificates
    enableArithAbort: true,
    connectionTimeout: 30000,
    requestTimeout: 30000
  },
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000
  }
};

// Database connection pool
let poolPromise;

const getPool = async () => {
  if (!poolPromise) {
    poolPromise = sql.connect(dbConfig);
  }
  return poolPromise;
};

// Test database connection on startup
getPool()
  .then(() => {
    console.log('✓ Connected to LTERMETA database');
  })
  .catch(err => {
    console.error('✗ Database connection failed:', err.message);
  });

// Health check endpoint
app.get('/api/health', async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query('SELECT 1 AS test');
    res.json({ 
      status: 'healthy', 
      database: 'connected',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ 
      status: 'unhealthy', 
      database: 'disconnected',
      error: error.message 
    });
  }
});

// SQL Query validation
const isQuerySafe = (sql) => {
  const sqlUpper = sql.toUpperCase().trim();
  
  // Must start with SELECT
  if (!sqlUpper.startsWith('SELECT')) {
    return { safe: false, reason: 'Query must start with SELECT' };
  }
  
  // Forbidden keywords
  const forbidden = [
    'DELETE', 'DROP', 'TRUNCATE', 'UPDATE', 'INSERT', 
    'ALTER', 'CREATE', 'EXEC', 'EXECUTE', 'sp_',
    'xp_', 'GRANT', 'REVOKE', 'INTO'
  ];
  
  for (const keyword of forbidden) {
    if (sqlUpper.includes(keyword)) {
      return { safe: false, reason: `Forbidden keyword: ${keyword}` };
    }
  }
  
  // Must query the images table
  if (!sqlUpper.includes('[LTERMETA].[DBO].[IMAGES]') && 
      !sqlUpper.includes('LTERMETA.DBO.IMAGES') &&
      !sqlUpper.includes('[DBO].[IMAGES]') &&
      !sqlUpper.includes('DBO.IMAGES')) {
    return { safe: false, reason: 'Query must target the images table' };
  }
  
  return { safe: true };
};

// Query endpoint
app.post('/api/query', async (req, res) => {
  const { sql: userSQL } = req.body;
  
  if (!userSQL) {
    return res.status(400).json({ error: 'No SQL query provided' });
  }
  
  // Validate query safety
  const validation = isQuerySafe(userSQL);
  if (!validation.safe) {
    return res.status(403).json({ error: validation.reason });
  }
  
  try {
    const pool = await getPool();
    const result = await pool.request().query(userSQL);
    
    // Return the rows
    res.json(result.recordset);
    
    console.log(`Query executed successfully: ${result.recordset.length} rows returned`);
    
  } catch (error) {
    console.error('Query error:', error.message);
    res.status(500).json({ 
      error: 'Database query failed',
      details: error.message 
    });
  }
});

// Test query endpoint - returns sample data
app.get('/api/test', async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT TOP 5 
        image_code, 
        photonum, 
        title, 
        photographer, 
        date, 
        expforest
      FROM [LTERMETA].[dbo].[images]
      ORDER BY date DESC
    `);
    
    res.json({
      message: 'Database connection successful',
      sampleData: result.recordset
    });
  } catch (error) {
    res.status(500).json({ 
      error: 'Test query failed',
      details: error.message 
    });
  }
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, closing database connections...');
  if (poolPromise) {
    await poolPromise.then(pool => pool.close());
  }
  process.exit(0);
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📊 Database: ${process.env.DB_SERVER}/${process.env.DB_NAME}`);
  console.log(`🔍 Test: http://localhost:${PORT}/api/test`);
});
