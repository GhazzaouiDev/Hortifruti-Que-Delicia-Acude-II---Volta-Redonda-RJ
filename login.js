// ==========================================
// 1. VERIFICAÇÃO DE SESSÃO ATIVA
// ==========================================
// Se o utilizador já estiver logado, redireciona automaticamente para o painel
document.addEventListener('DOMContentLoaded', async () => {
    const { data: { session }, error } = await window.supabaseClient.auth.getSession();
    
    if (session) {
        window.location.href = 'painel.html';
    }
});

// ==========================================
// 2. PROCESSAMENTO DO LOGIN
// ==========================================
document.getElementById('form-login').addEventListener('submit', async (e) => {
    e.preventDefault(); // Impede a página de recarregar
    
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    
    const btnEntrar = document.getElementById('btn-entrar');
    const msgErro = document.getElementById('msg-erro');
    const textoErro = document.getElementById('texto-erro');
    
    // Altera o estado do botão para loading
    btnEntrar.innerHTML = `
        <svg class="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
        A Autenticar...
    `;
    btnEntrar.disabled = true;
    msgErro.classList.add('hidden'); // Esconde erros anteriores

    // Tenta fazer o login no Supabase
    const { data, error } = await window.supabaseClient.auth.signInWithPassword({
        email: email,
        password: password,
    });

    if (error) {
        // Se falhar, mostra a mensagem de erro
        console.error("Erro de Autenticação:", error.message);
        
        let mensagem = "Ocorreu um erro ao tentar entrar.";
        if (error.message.includes("Invalid login credentials")) {
            mensagem = "Email ou palavra-passe incorretos.";
        } else if (error.message.includes("Email not confirmed")) {
            mensagem = "Por favor, confirme o seu email antes de entrar.";
        }
        
        textoErro.innerText = mensagem;
        msgErro.classList.remove('hidden');
        
        // Restaura o botão
        btnEntrar.innerHTML = 'Entrar no Sistema';
        btnEntrar.disabled = false;
    } else {
        // Se tiver sucesso, o próprio Supabase guarda o token no LocalStorage.
        // Basta redirecionar para o painel.
        window.location.href = 'painel.html';
    }
});