// config.js

window.CONFIG = {
    // Credenciais do Supabase (Banco de Dados e Autenticação)
    SUPABASE_URL: 'https://csurhwfareqpdexzdcvc.supabase.co',
    SUPABASE_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNzdXJod2ZhcmVxcGRleHpkY3ZjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI2MTc1OTYsImV4cCI6MjEwODE5MzU5Nn0.0O9p7Jryj1HWH_u3zc92NgChocIJXlNnHA0nWuSMX5A',
    
    // Credenciais Seguras do Cloudinary para Frontend (Armazenamento de Imagens)
    CLOUDINARY_URL: 'https://api.cloudinary.com/v1_1/db93ynvka/image/upload',
    CLOUDINARY_PRESET: 'portfolio',
    
    // Fallback do Hortifruti (Se o sistema não conseguir ler o painel admin por algum motivo)
    TELEFONE_WHATSAPP: '5524999999999' 
};

// O 'window.' força a variável a ser global e acessível por todos os outros ficheiros JS (app.js, painel.js, login.js)
// Como este ficheiro é carregado depois da biblioteca do Supabase, o objeto 'supabase' já existe na memória
window.supabaseClient = supabase.createClient(window.CONFIG.SUPABASE_URL, window.CONFIG.SUPABASE_KEY);