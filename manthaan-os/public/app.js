// Manthaan OS Frontend Application
const API_BASE = '/api';
let sessionId = null;
let currentPage = 1;
let map = null;
let markers = [];

const DISTRICT_CENTROIDS = {
  'Ajmer': [26.45, 74.64], 'Alwar': [27.56, 76.60], 'Banswara': [23.54, 74.44],
  'Baran': [25.10, 76.52], 'Barmer': [25.75, 71.39], 'Bharatpur': [27.22, 77.49],
  'Bhilwara': [25.35, 74.63], 'Bikaner': [28.02, 73.31], 'Bundi': [25.44, 75.64],
  'Chittorgarh': [24.88, 74.63], 'Churu': [28.30, 74.96], 'Dausa': [26.89, 76.34],
  'Dholpur': [26.70, 77.89], 'Dungarpur': [23.84, 73.71], 'Hanumangarh': [29.58, 74.33],
  'Jaipur': [26.92, 75.82], 'Jaisalmer': [26.92, 70.90], 'Jalore': [25.35, 72.62],
  'Jhalawar': [24.60, 76.16], 'Jhunjhunu': [28.13, 75.40], 'Jodhpur': [26.29, 73.02],
  'Karauli': [26.50, 77.02], 'Kota': [25.18, 75.85], 'Nagaur': [27.20, 73.73],
  'Pali': [25.77, 73.33], 'Pratapgarh': [23.87, 74.78], 'Rajsamand': [25.07, 73.88],
  'Sawai Madhopur': [26.00, 76.36], 'Sikar': [27.61, 75.14], 'Sirohi': [24.89, 72.86],
  'Sri Ganganagar': [29.92, 73.88], 'Tonk': [26.17, 75.79], 'Udaipur': [24.57, 73.69]
};

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
  console.log('Initializing Manthaan OS...');
  sessionId = localStorage.getItem('manthaan_session') || generateSessionId();
  localStorage.setItem('manthaan_session', sessionId);

  // Set up navigation
  setupNavigation();
  
  // Load initial data
  loadDashboard();
  loadDistrictDropdowns();

  // Set up event listeners
  setupEventListeners();
});

function generateSessionId() {
  return 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

function setupNavigation() {
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const panelId = item.dataset.panel;
      
      // Update active nav
      document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
      item.classList.add('active');
      
      // Update active panel
      document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
      const panel = document.getElementById(panelId);
      if (panel) {
        panel.classList.add('active');
        
        // Load panel-specific data
        if (panelId === 'map') loadMap();
        if (panelId === 'gps') loadGPs();
        if (panelId === 'wards') loadWards();
        if (panelId === 'rankings') loadRankings();
      }
    });
  });
}

function setupEventListeners() {
  // Dashboard
  document.getElementById('btn-apply-filters')?.addEventListener('click', loadGPs);
  document.getElementById('gp-search')?.addEventListener('keyup', (e) => {
    if (e.key === 'Enter') loadGPs();
  });

  // Pagination
  document.getElementById('next-page')?.addEventListener('click', () => {
    currentPage++;
    loadGPs();
  });
  document.getElementById('prev-page')?.addEventListener('click', () => {
    if (currentPage > 1) currentPage--;
    loadGPs();
  });

  // Aspirations
  document.getElementById('btn-upload')?.addEventListener('click', uploadAspirations);

  // Talk to Data
  document.getElementById('btn-send')?.addEventListener('click', sendQuestion);
  document.getElementById('user-question')?.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendQuestion();
  });
  document.getElementById('btn-apply-talk-filters')?.addEventListener('click', () => {
    // Filters will be applied when sending query
  });
  document.querySelectorAll('.query-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.getElementById('user-question').value = chip.textContent;
      document.getElementById('user-question').focus();
    });
  });

  // Rankings
  document.getElementById('btn-rural-rankings')?.addEventListener('click', loadRankings);
  document.getElementById('btn-urban-rankings')?.addEventListener('click', () => {
    // Toggle to urban mode
    loadRankings('urban');
  });

  // Map filters
  document.getElementById('filter-district-map')?.addEventListener('change', loadMap);
  document.getElementById('filter-zone-map')?.addEventListener('change', loadMap);
  document.getElementById('filter-band-map')?.addEventListener('change', loadMap);
}

async function loadDashboard() {
  try {
    const response = await fetch(`${API_BASE}/stats/summary`);
    const data = await response.json();

    document.getElementById('kpi-total-gps').textContent = (data.summary?.total_gps || 0).toLocaleString();
    document.getElementById('kpi-critical').textContent = (data.summary?.critical_count || 0).toLocaleString();
    document.getElementById('kpi-moderate').textContent = (data.summary?.moderate_count || 0).toLocaleString();
    document.getElementById('kpi-ontrack').textContent = (data.summary?.on_track_count || 0).toLocaleString();
    document.getElementById('kpi-avg-cni').textContent = ((data.summary?.avg_cni || 0).toFixed(1));
    document.getElementById('kpi-fhtc').textContent = ((data.water_stats?.avg_fhtc || 0).toFixed(1)) + '%';

    // Draw chart
    const districts = data.district_breakdown.slice(0, 10);
    const ctx = document.getElementById('districtChart')?.getContext('2d');
    if (ctx) {
      new Chart(ctx, {
        type: 'bar',
        data: {
          labels: districts.map(d => d.district),
          datasets: [{
            label: 'Average CNI Score',
            data: districts.map(d => d.avg_cni),
            backgroundColor: '#F97316',
            borderRadius: 4
          }]
        },
        options: {
          indexAxis: 'x',
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { beginAtZero: true, max: 100 }
          }
        }
      });
    }
  } catch (error) {
    console.error('Error loading dashboard:', error);
  }
}

async function loadDistrictDropdowns() {
  try {
    const response = await fetch(`${API_BASE}/districts`);
    const districts = await response.json();

    const selectors = ['filter-district-gps', 'filter-district-map', 'filter-district-wards', 'talk-filter-district', 'filter-district-rankings'];
    selectors.forEach(id => {
      const select = document.getElementById(id);
      if (select) {
        districts.forEach(district => {
          const option = document.createElement('option');
          option.value = district.district;
          option.textContent = district.district;
          select.appendChild(option);
        });
      }
    });
  } catch (error) {
    console.error('Error loading districts:', error);
  }
}

async function loadGPs() {
  try {
    const filters = new URLSearchParams({
      district: document.getElementById('filter-district-gps')?.value || '',
      zone: document.getElementById('filter-zone-gps')?.value || '',
      band: document.getElementById('filter-band-gps')?.value || '',
      search: document.getElementById('gp-search')?.value || '',
      limit: 50,
      offset: (currentPage - 1) * 50
    });

    const response = await fetch(`${API_BASE}/gps?${filters}`);
    const data = await response.json();

    const tbody = document.getElementById('gps-tbody');
    tbody.innerHTML = '';

    data.data.forEach(gp => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${gp.gp_eng || '-'}</td>
        <td>${gp.district_eng || '-'}</td>
        <td>${gp.block_eng || '-'}</td>
        <td>${(gp.pop_est2026 || 0).toLocaleString()}</td>
        <td>${((gp.fhtc_pct || 0).toFixed(1))}%</td>
        <td>${((gp.cni_score || 0).toFixed(1))}</td>
        <td><span class="band-${gp.cni_band?.toLowerCase() || 'on-track'}">${gp.cni_band || 'ON TRACK'}</span></td>
      `;
      tbody.appendChild(row);
    });

    document.getElementById('page-info').textContent = `Page ${currentPage} of ${data.pages || 1}`;
    document.getElementById('next-page').disabled = currentPage >= (data.pages || 1);
    document.getElementById('prev-page').disabled = currentPage <= 1;
  } catch (error) {
    console.error('Error loading GPs:', error);
  }
}

async function loadWards() {
  try {
    const filters = new URLSearchParams({
      district: document.getElementById('filter-district-wards')?.value || '',
      limit: 50
    });

    const response = await fetch(`${API_BASE}/wards?${filters}`);
    const data = await response.json();

    const tbody = document.getElementById('wards-tbody');
    tbody.innerHTML = '';

    data.data.forEach(ward => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${ward.ward || '-'}</td>
        <td>${ward.district || '-'}</td>
        <td>${ward.ulb || '-'}</td>
        <td>${(ward.pop_est2026 || 0).toLocaleString()}</td>
        <td>${((ward.cni_score || 0).toFixed(1))}</td>
        <td><span class="band-${ward.cni_band?.toLowerCase() || 'on-track'}">${ward.cni_band || 'ON TRACK'}</span></td>
      `;
      tbody.appendChild(row);
    });
  } catch (error) {
    console.error('Error loading wards:', error);
  }
}

function loadMap() {
  if (!map) {
    map = L.map('map').setView([27.02, 74.21], 7);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: 'OpenStreetMap'
    }).addTo(map);
  }

  // Clear existing markers
  markers.forEach(m => map.removeLayer(m));
  markers = [];

  // Load GPs for map
  const filters = new URLSearchParams({
    district: document.getElementById('filter-district-map')?.value || '',
    zone: document.getElementById('filter-zone-map')?.value || '',
    band: document.getElementById('filter-band-map')?.value || '',
    limit: 1000
  });

  fetch(`${API_BASE}/gps?${filters}`)
    .then(r => r.json())
    .then(data => {
      data.data.forEach(gp => {
        const lat = gp.lat || DISTRICT_CENTROIDS[gp.district_eng]?.[0];
        const lng = gp.lng || DISTRICT_CENTROIDS[gp.district_eng]?.[1];

        if (lat && lng) {
          const color = {
            'CRITICAL': '#EF4444',
            'MODERATE': '#F59E0B',
            'ON TRACK': '#10B981'
          }[gp.cni_band] || '#10B981';

          const marker = L.circleMarker([lat, lng], {
            radius: 5,
            color: color,
            fillColor: color,
            fillOpacity: 0.7,
            weight: 1
          }).bindPopup(`${gp.gp_eng}<br>CNI: ${(gp.cni_score || 0).toFixed(1)}<br>${gp.cni_band || 'ON TRACK'}`);

          marker.addTo(map);
          markers.push(marker);
        }
      });
    });
}

async function uploadAspirations() {
  const input = document.getElementById('csv-upload');
  if (!input.files.length) {
    alert('Please select a CSV file');
    return;
  }

  const formData = new FormData();
  formData.append('file', input.files[0]);

  try {
    const response = await fetch(`${API_BASE}/aspirations/upload`, {
      method: 'POST',
      body: formData
    });

    const data = await response.json();
    const resultsDiv = document.getElementById('upload-results');
    resultsDiv.innerHTML = `
      <h3>Upload Results</h3>
      <p>Total Accepted: ${data.summary.accepted} | Under Review: ${data.summary.review} | Rejected: ${data.summary.rejected} | Funded: ${data.summary.funded}</p>
      <p>Total Budget: Rs ${(data.summary.total_budget / 10000000).toFixed(2)} Crore</p>
    `;
    resultsDiv.classList.remove('hidden');
  } catch (error) {
    alert('Upload failed: ' + error.message);
  }
}

async function sendQuestion() {
  const question = document.getElementById('user-question').value.trim();
  if (!question) return;

  const chatArea = document.getElementById('chat-area');
  
  // Add user message
  const userMsg = document.createElement('div');
  userMsg.className = 'message user';
  userMsg.textContent = question;
  chatArea.appendChild(userMsg);

  // Show typing indicator
  const typingMsg = document.createElement('div');
  typingMsg.className = 'message assistant';
  typingMsg.textContent = 'Typing...';
  chatArea.appendChild(typingMsg);

  document.getElementById('user-question').value = '';

  try {
    const filters = {
      district: document.getElementById('talk-filter-district')?.value,
      zone: document.getElementById('talk-filter-zone')?.value
    };

    const response = await fetch(`${API_BASE}/talk-to-data`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, session_id: sessionId, filters })
    });

    const data = await response.json();
    chatArea.removeChild(typingMsg);

    const assistantMsg = document.createElement('div');
    assistantMsg.className = data.no_context ? 'message no-context' : 'message assistant';
    assistantMsg.textContent = data.answer || 'No response';
    chatArea.appendChild(assistantMsg);

    // Update context scope
    const scopeDiv = document.getElementById('context-scope');
    if (Object.keys(filters).some(k => filters[k])) {
      const scopeText = Object.entries(filters).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join(', ');
      document.getElementById('scope-text').textContent = scopeText;
      scopeDiv.style.display = 'block';
    }

    chatArea.scrollTop = chatArea.scrollHeight;
  } catch (error) {
    chatArea.removeChild(typingMsg);
    const errorMsg = document.createElement('div');
    errorMsg.className = 'message no-context';
    errorMsg.textContent = 'Error: ' + error.message;
    chatArea.appendChild(errorMsg);
  }
}

async function loadRankings(type = 'rural') {
  try {
    const url = type === 'rural' 
      ? `${API_BASE}/stats/cni/top?n=100`
      : `${API_BASE}/wards`;

    const response = await fetch(url);
    const data = await response.json();

    const tbody = document.getElementById('rankings-tbody');
    tbody.innerHTML = '';

    const items = Array.isArray(data) ? data : data.data || [];
    items.forEach((item, idx) => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${idx + 1}</td>
        <td>${(item.gp_eng || item.ward) || '-'}</td>
        <td>${(item.district_eng || item.district) || '-'}</td>
        <td>${((item.pop_est2026 || 0).toLocaleString())}</td>
        <td>${((item.cni_score || 0).toFixed(1))}</td>
        <td><span class="band-${item.cni_band?.toLowerCase() || 'on-track'}">${item.cni_band || 'ON TRACK'}</span></td>
      `;
      tbody.appendChild(row);
    });
  } catch (error) {
    console.error('Error loading rankings:', error);
  }
}
