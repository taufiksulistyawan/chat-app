const socket = io();
const messagesList = document.getElementById('messages');
const messageInput = document.getElementById('message-input');
const imageInput = document.getElementById('image-input');
const uploadBtn = document.getElementById('upload-btn');
const sendBtn = document.getElementById('send-btn');

// Ambil username dari localStorage atau prompt
let username = localStorage.getItem('username');
if (!username) {
  username = prompt('Masukkan username Anda:');
  if (username) {
    localStorage.setItem('username', username);
  } else {
    username = 'Anonymous';
  }
}

// Load pesan lama saat halaman load
fetch('/messages')
  .then(res => res.json())
  .then(messages => {
    messages.forEach(msg => displayMessage(msg, msg.username === username));
  });

// Handle upload gambar
uploadBtn.addEventListener('click', () => {
  imageInput.click();
});

imageInput.addEventListener('change', () => {
  const file = imageInput.files[0];
  if (file) {
    const formData = new FormData();
    formData.append('image', file);
    
    fetch('/upload', { method: 'POST', body: formData })
      .then(res => res.json())
      .then(data => {
        if (data.filename) {
          socket.emit('chat message', { username, message: '', image: data.filename });
        }
      })
      .catch(err => alert('Upload gagal: ' + err.message));
  }
});

// Kirim pesan teks
sendBtn.addEventListener('click', sendMessage);
messageInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') sendMessage();
});

function sendMessage() {
  const message = messageInput.value.trim();
  if (message) {
    socket.emit('chat message', { username, message, image: null });
    messageInput.value = '';
  }
}

// Tampilkan pesan
socket.on('chat message', (data) => {
  displayMessage(data, data.username === username);
  scrollToBottom();
});

socket.on('user joined', (msg) => {
  const item = document.createElement('li');
  item.textContent = msg;
  item.style.fontStyle = 'italic';
  item.style.color = '#888';
  messagesList.appendChild(item);
  scrollToBottom();
});

function displayMessage(data, isOwn) {
  const item = document.createElement('li');
  item.className = `message ${isOwn ? 'own' : 'other'}`;
  
  const usernameEl = document.createElement('div');
  usernameEl.className = 'username';
  usernameEl.textContent = data.username;
  item.appendChild(usernameEl);
  
  if (data.image) {
    const img = document.createElement('img');
    img.src = `/uploads/${data.image}`;
    img.className = 'image-thumb';
    img.onclick = () => window.open(img.src, '_blank'); // Klik untuk full size
    item.appendChild(img);
  }
  
  if (data.message) {
    const msgEl = document.createElement('div');
    msgEl.textContent = data.message;
    item.appendChild(msgEl);
  }
  
  const timestampEl = document.createElement('div');
  timestampEl.className = 'timestamp';
  timestampEl.textContent = data.timestamp;
  item.appendChild(timestampEl);
  
  messagesList.appendChild(item);
}

function scrollToBottom() {
  messagesList.scrollTop = messagesList.scrollHeight;
}
