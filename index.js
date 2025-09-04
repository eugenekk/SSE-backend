const express = require('express');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = 8080;

// Middleware
app.use(cors());
app.use(express.json());

// In-memory storage
const jobQueue = [];
const completedJobs = [];
let processingJob = null;
const sseClients = new Set();

// Job processing times (in milliseconds)
const JOB_DURATIONS = {
  standard: 5000,
  long: 10000,
  extended: 15000
};

// SSE endpoint
app.get('/api/events', (req, res) => {
  console.log('New SSE client connected');
  
  // Set headers for SSE
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'Access-Control-Allow-Origin': '*'
  });

  // Add client to set
  sseClients.add(res);

  // Send initial connection message with current queue status
  res.write('event: connected\ndata: {"status":"connected"}\n\n');
  
  // Send current queue status immediately
  broadcastQueueStatus(res);

  // Heartbeat to keep connection alive
  const heartbeat = setInterval(() => {
    res.write('event: heartbeat\ndata: {}\n\n');
  }, 30000);

  // Handle client disconnect
  req.on('close', () => {
    console.log('SSE client disconnected');
    sseClients.delete(res);
    clearInterval(heartbeat);
  });
});

// Broadcast event to all SSE clients
function broadcastEvent(eventName, data) {
  const message = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
  sseClients.forEach(client => {
    client.write(message);
  });
}

// Broadcast queue status to specific client or all clients
function broadcastQueueStatus(client = null) {
  const status = {
    pending: jobQueue.length,
    processing: processingJob ? processingJob.jobId : null,
    completed: completedJobs.length
  };
  
  const message = `event: queue-status\ndata: ${JSON.stringify(status)}\n\n`;
  
  if (client) {
    client.write(message);
  } else {
    sseClients.forEach(c => c.write(message));
  }
}

// Process jobs from queue
async function processQueue() {
  if (processingJob || jobQueue.length === 0) {
    return;
  }

  const job = jobQueue.shift();
  processingJob = job;
  job.status = 'processing';
  
  console.log(`Processing job ${job.jobId} (${job.type})`);
  
  // Broadcast updated queue status when job starts processing
  broadcastQueueStatus();
  
  const duration = JOB_DURATIONS[job.type] || 5000;
  const progressInterval = duration / 4;
  
  try {
    // Simulate random failure (10% chance)
    if (Math.random() < 0.1) {
      throw new Error('Random processing failure for testing');
    }
    
    // Send progress updates
    for (let progress = 25; progress <= 100; progress += 25) {
      await new Promise(resolve => setTimeout(resolve, progressInterval));
      
      // Another chance for failure during processing (5%)
      if (progress === 50 && Math.random() < 0.05) {
        throw new Error('Processing interrupted at 50%');
      }
      
      if (progress < 100) {
        broadcastEvent('job-progress', {
          jobId: job.jobId,
          progress
        });
      }
    }
    
    // Complete the job
    job.status = 'completed';
    job.completedAt = new Date().toISOString();
    completedJobs.push(job);
    
    broadcastEvent('job-complete', {
      jobId: job.jobId,
      result: {
        message: `Job ${job.jobId} completed successfully`,
        type: job.type,
        duration: duration
      }
    });
    
    console.log(`Job ${job.jobId} completed`);
    
  } catch (error) {
    // Handle job failure
    job.status = 'failed';
    job.error = error.message;
    job.failedAt = new Date().toISOString();
    completedJobs.push(job);
    
    broadcastEvent('job-error', {
      jobId: job.jobId,
      error: error.message
    });
    
    console.error(`Job ${job.jobId} failed:`, error.message);
  } finally {
    processingJob = null;
    
    // Broadcast updated queue status after job completion or failure
    broadcastQueueStatus();
    
    // Process next job if available
    processQueue();
  }
}

// Create job endpoint
app.post('/api/generate', (req, res) => {
  const { type = 'standard', data = {} } = req.body;
  
  // Validate job type
  if (!['standard', 'long', 'extended'].includes(type)) {
    return res.status(400).json({
      error: 'Invalid job type. Must be: standard, long, or extended'
    });
  }
  
  // Limit queue size (prevent abuse)
  if (jobQueue.length >= 100) {
    return res.status(503).json({
      error: 'Queue is full. Please try again later.'
    });
  }
  
  const jobId = uuidv4();
  const job = {
    jobId,
    type,
    data,
    status: 'queued',
    createdAt: new Date().toISOString()
  };
  
  jobQueue.push(job);
  console.log(`Job ${jobId} created and queued (${type})`);
  
  // Broadcast updated queue status when new job is added
  broadcastQueueStatus();
  
  // Start processing if not already running
  processQueue();
  
  res.json({
    jobId,
    status: 'queued',
    estimatedTime: JOB_DURATIONS[type] || 5000
  });
});

// Queue status endpoint
app.get('/api/queue/status', (req, res) => {
  const failed = completedJobs.filter(j => j.status === 'failed').length;
  const succeeded = completedJobs.filter(j => j.status === 'completed').length;
  
  res.json({
    pending: jobQueue.length,
    processing: processingJob ? processingJob.jobId : null,
    completed: succeeded,
    failed: failed,
    total: completedJobs.length
  });
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', connectedClients: sseClients.size });
});

// Start server
app.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
  console.log('Endpoints:');
  console.log('  POST /api/generate - Create new job');
  console.log('  GET  /api/events - SSE event stream');
  console.log('  GET  /api/queue/status - Queue status');
  console.log('  GET  /health - Health check');
});