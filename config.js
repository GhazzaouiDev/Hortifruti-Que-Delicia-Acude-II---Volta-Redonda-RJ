// config.js

window.CONFIG = {
    // Credenciais do Supabase (Banco de Dados e Autenticação)
    SUPABASE_URL: 'https://csurhwfareqpdexzdcvc.supabase.co',
    SUPABASE_KEY: '********',
    
    // Credenciais Seguras do Cloudinary para Frontend (Armazenamento de Imagens)
    CLOUDINARY_URL: 'https://api.cloudinary.com/v1_1/db93ynvka/image/upload',
    CLOUDINARY_PRESET: 'portfolio',
    
    // Fallback do Hortifruti (Se o sistema não conseguir ler o painel admin por algum motivo)
    TELEFONE_WHATSAPP: '5524999999999' 
};

// O 'window.' força a variável a ser global e acessível por todos os outros ficheiros JS (app.js, painel.js, login.js)
// Como este ficheiro é carregado depois da biblioteca do Supabase, o objeto 'supabase' já existe na memória
window.supabaseClient = supabase.createClient(window.CONFIG.SUPABASE_URL, window.CONFIG.SUPABASE_KEY);
