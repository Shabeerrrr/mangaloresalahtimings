const express = require('express');
const multer = require('multer');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));
app.use('/uploads', express.static('uploads'));

// Ensure directories exist
const uploadsDir = path.join(__dirname, 'uploads');
const dataDir = path.join(__dirname, 'data');
const dataFile = path.join(dataDir, 'masjids.json');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
  console.log('Created uploads directory');
}
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
  console.log('Created data directory');
}
if (!fs.existsSync(dataFile)) {
  fs.writeFileSync(dataFile, JSON.stringify([], null, 2));
  console.log('Created masjids.json file');
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = file.originalname ? path.extname(file.originalname) : '.jpg';
    cb(null, uniqueSuffix + ext);
  }
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    try {
      // Check if file object exists
      if (!file) {
        return cb(new Error('No file provided'));
      }

      // Get file extension
      const ext = file.originalname ? path.extname(file.originalname).toLowerCase() : '';
      
      // Allowed file types
      const allowedExtensions = ['.jpg', '.jpeg', '.png', '.gif'];
      const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif'];
      
      // Check extension
      const hasValidExtension = allowedExtensions.includes(ext);
      
      // Check mimetype
      const hasValidMimeType = file.mimetype && allowedMimeTypes.includes(file.mimetype.toLowerCase());
      
      if (hasValidExtension && hasValidMimeType) {
        cb(null, true);
      } else {
        cb(new Error('Only image files (JPEG, PNG, GIF) are allowed!'));
      }
    } catch (error) {
      console.error('File filter error:', error);
      cb(new Error('Error validating file: ' + error.message));
    }
  }
});

// Helper function to read masjids data
function readMasjids() {
  try {
    if (!fs.existsSync(dataFile)) {
      return [];
    }
    const data = fs.readFileSync(dataFile, 'utf8');
    if (!data || data.trim() === '') {
      return [];
    }
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading masjids:', error);
    return [];
  }
}

// Helper function to write masjids data
function writeMasjids(masjids) {
  try {
    fs.writeFileSync(dataFile, JSON.stringify(masjids, null, 2));
  } catch (error) {
    console.error('Error writing masjids:', error);
    throw error;
  }
}

// Routes

// Get all masjids
app.get('/api/masjids', (req, res) => {
  try {
    const masjids = readMasjids();
    res.json(masjids);
  } catch (error) {
    console.error('Error getting masjids:', error);
    res.status(500).json({ error: 'Failed to load masjids' });
  }
});

// Add new masjid
app.post('/api/masjids', (req, res, next) => {
  upload.single('timingPhoto')(req, res, (err) => {
    if (err) {
      console.error('Multer error:', err);
      return res.status(400).json({ error: err.message });
    }
    
    try {
      console.log('POST /api/masjids - Request received');
      console.log('Body:', req.body);
      console.log('File:', req.file ? {
        filename: req.file.filename,
        originalname: req.file.originalname,
        mimetype: req.file.mimetype,
        size: req.file.size
      } : 'No file');
      
      const name = req.body.name;
      const location = req.body.location;
      const address = req.body.address || '';
      
      if (!name || !name.trim()) {
        return res.status(400).json({ error: 'Masjid Name is required' });
      }
      
      if (!location || !location.trim()) {
        return res.status(400).json({ error: 'Location is required' });
      }

      const masjids = readMasjids();
      const newMasjid = {
        id: Date.now().toString(),
        name: name.trim(),
        location: location.trim(),
        address: address.trim(),
        photo: req.file ? `/uploads/${req.file.filename}` : '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      masjids.push(newMasjid);
      writeMasjids(masjids);

      console.log('New masjid added successfully:', newMasjid);
      res.json({ success: true, masjid: newMasjid });
    } catch (error) {
      console.error('Error adding masjid:', error);
      console.error('Error stack:', error.stack);
      res.status(500).json({ 
        error: error.message || 'Failed to add masjid'
      });
    }
  });
});

// Update masjid
app.put('/api/masjids/:id', (req, res, next) => {
  upload.single('timingPhoto')(req, res, (err) => {
    if (err) {
      console.error('Multer error:', err);
      return res.status(400).json({ error: err.message });
    }
    
    try {
      const { id } = req.params;

      const masjids = readMasjids();
      const index = masjids.findIndex(m => m.id === id);

      if (index === -1) {
        return res.status(404).json({ error: 'Masjid not found' });
      }

      const masjid = masjids[index];

      const clearPhoto = req.body && (req.body.clearPhoto === true || req.body.clearPhoto === 'true');
      if (clearPhoto) {
        masjid.photo = '';
        console.log('Photo cleared for masjid:', masjid.name);
      }
      
      // Update photo if new one uploaded
      if (req.file) {
        masjid.photo = `/uploads/${req.file.filename}`;
        console.log('Photo updated for masjid:', masjid.name);
      }

      masjid.updatedAt = new Date().toISOString();
      writeMasjids(masjids);

      res.json({ success: true, masjid });
    } catch (error) {
      console.error('Error updating masjid:', error);
      res.status(500).json({ error: error.message });
    }
  });
});

// Delete masjid
app.delete('/api/masjids/:id', (req, res) => {
  try {
    const { id } = req.params;
    const masjids = readMasjids();
    const filtered = masjids.filter(m => m.id !== id);
    writeMasjids(filtered);
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting masjid:', error);
    res.status(500).json({ error: error.message });
  }
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Unhandled error:', error);
  res.status(500).json({ error: error.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Upload directory: ${uploadsDir}`);
  console.log(`Data file: ${dataFile}`);
});