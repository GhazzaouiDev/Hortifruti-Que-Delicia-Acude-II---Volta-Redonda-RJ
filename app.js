let carrinho = JSON.parse(localStorage.getItem('carrinhoHortifruti')) || [];
let produtosCompletos = [];
let configsLoja = { aceita_entrega: true, aceita_retirada: true, minimo_entrega: 0, minimo_retirada: 0, taxa_entrega: 0, taxa_retirada: 0, telefone_whatsapp: '', modo_venda: 'ambos' };
let realtimeConectado = false;
let itemEditandoIndex = -1;

let metricaGlobal = 'kg'; 
let metricasLocais = {}; 

let clienteAtual = JSON.parse(localStorage.getItem('clienteLogadoHortifruti')) || null;

window.salvarCarrinho = function() { localStorage.setItem('carrinhoHortifruti', JSON.stringify(carrinho)); };

// ==========================================
// TOAST NOTIFICATIONS
// ==========================================
window.mostrarToast = function(mensagem) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'bg-gray-900 text-white px-4 py-3 rounded-xl shadow-2xl text-sm font-bold flex items-center gap-3 transform transition-all duration-300 translate-x-[120%] pointer-events-auto';
    toast.innerHTML = `<div class="bg-green-500 rounded-full p-1"><svg class="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"></path></svg></div> <span>${mensagem}</span>`;
    container.appendChild(toast);
    setTimeout(() => toast.classList.remove('translate-x-[120%]'), 10);
    setTimeout(() => { toast.classList.add('translate-x-[120%]'); setTimeout(() => toast.remove(), 300); }, 2500);
};

// ==========================================
// NAVEGAÇÃO E MÉTRICAS (BLINDADAS)
// ==========================================
window.mudarAbaCliente = function(aba) {
    ['inicio', 'pedidos', 'carrinho'].forEach(a => {
        const elemento = document.getElementById(`aba-${a}`);
        if(elemento) elemento.classList.add('hidden');
    });
    const abaAtiva = document.getElementById(`aba-${aba}`);
    if(abaAtiva) abaAtiva.classList.remove('hidden');
    
    if(aba === 'carrinho') renderizarCarrinho();
    if(aba === 'pedidos') carregarMeusPedidos();
    window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.mudarMetricaGlobal = function(tipo) {
    metricaGlobal = tipo; metricasLocais = {};
    document.getElementById('btn-global-kg').className = `px-4 py-1.5 rounded text-sm font-bold transition ${tipo==='kg' ? 'bg-white shadow-sm text-green-700' : 'text-gray-500 hover:text-gray-800'}`;
    document.getElementById('btn-global-un').className = `px-4 py-1.5 rounded text-sm font-bold transition ${tipo==='un' ? 'bg-white shadow-sm text-green-700' : 'text-gray-500 hover:text-gray-800'}`;
    filtrarCategoria(document.querySelector('.cat-btn.bg-green-600').id.replace('cat-','') === 'all' ? null : document.querySelector('.cat-btn.bg-green-600').id.replace('cat-',''));
};

window.mudarMetricaLocal = function(id, tipo) {
    metricasLocais[id] = tipo;
    filtrarCategoria(document.querySelector('.cat-btn.bg-green-600').id.replace('cat-','') === 'all' ? null : document.querySelector('.cat-btn.bg-green-600').id.replace('cat-',''));
};

// ==========================================
// AUTENTICAÇÃO E PERFIL DO CLIENTE (CRM)
// ==========================================
function atualizarUICliente() {
    if(clienteAtual) {
        document.getElementById('txt-perfil').innerText = clienteAtual.nome.split(' ')[0];
        document.getElementById('btn-perfil').classList.add('bg-green-50', 'text-green-700', 'border-green-200');
        document.getElementById('cliente-nome').value = clienteAtual.nome;
        document.getElementById('cliente-cpf').value = clienteAtual.documento;
        document.getElementById('cliente-whatsapp').value = clienteAtual.telefone;
    } else {
        document.getElementById('txt-perfil').innerText = 'Entrar';
        document.getElementById('btn-perfil').classList.remove('bg-green-50', 'text-green-700', 'border-green-200');
        document.getElementById('cliente-nome').value = '';
        document.getElementById('cliente-cpf').value = '';
        document.getElementById('cliente-whatsapp').value = '';
    }
}

window.abrirModalAuth = function() {
    document.getElementById('modal-auth-cliente').classList.remove('hidden');
    document.getElementById('auth-step-1').classList.remove('hidden');
    document.getElementById('auth-step-2').classList.add('hidden');
    
    if(clienteAtual) {
        document.getElementById('auth-doc').classList.add('hidden');
        document.getElementById('btn-auth-verificar').classList.add('hidden');
        document.getElementById('area-logado').classList.remove('hidden');
    } else {
        document.getElementById('auth-doc').classList.remove('hidden');
        document.getElementById('btn-auth-verificar').classList.remove('hidden');
        document.getElementById('area-logado').classList.add('hidden');
        document.getElementById('auth-doc').value = '';
    }
};

window.verificarClienteBase = async function() {
    const docInput = document.getElementById('auth-doc').value.trim();
    if(!docInput) return mostrarToast("Digite o seu documento.");
    
    const btn = document.getElementById('btn-auth-verificar');
    btn.innerText = 'A verificar...'; btn.disabled = true;

    try {
        // CORREÇÃO: maybeSingle() evita o erro 406 se o utilizador não existir
        const { data, error } = await window.supabaseClient.from('clientes').select('*').eq('documento', docInput).maybeSingle();
        
        if(error) throw error;

        if(data) {
            clienteAtual = data;
            localStorage.setItem('clienteLogadoHortifruti', JSON.stringify(data));
            atualizarUICliente();
            document.getElementById('modal-auth-cliente').classList.add('hidden');
            mostrarToast(`Bem-vindo de volta, ${data.nome.split(' ')[0]}!`);
            carregarMeusPedidos(); 
        } else {
            document.getElementById('auth-step-1').classList.add('hidden');
            document.getElementById('auth-step-2').classList.remove('hidden');
            document.getElementById('reg-doc').value = docInput;
            mudarTipoAuth(docInput.replace(/\D/g, '').length > 11 ? 'PJ' : 'PF');
        }
    } catch(e) { console.error(e); mostrarToast("Erro na verificação do documento."); }
    btn.innerText = 'Continuar'; btn.disabled = false;
};

window.mudarTipoAuth = function(tipo) {
    document.getElementById('reg-tipo').value = tipo;
    if(tipo === 'PF') {
        document.getElementById('tab-auth-pf').className = 'flex-1 pb-3 text-sm font-bold tab-auth-active transition';
        document.getElementById('tab-auth-pj').className = 'flex-1 pb-3 text-sm font-bold text-gray-500 transition';
        document.getElementById('lbl-nome').innerText = 'Nome Completo';
        document.getElementById('lbl-telefone').innerText = 'WhatsApp Principal';
        document.getElementById('box-pj-extras').classList.add('hidden');
    } else {
        document.getElementById('tab-auth-pj').className = 'flex-1 pb-3 text-sm font-bold tab-auth-active transition';
        document.getElementById('tab-auth-pf').className = 'flex-1 pb-3 text-sm font-bold text-gray-500 transition';
        document.getElementById('lbl-nome').innerText = 'Razão Social / Nome da Empresa';
        document.getElementById('lbl-telefone').innerText = 'WhatsApp da Empresa';
        document.getElementById('box-pj-extras').classList.remove('hidden');
    }
};

window.abrirEdicaoPerfil = function() {
    if(!clienteAtual) return;
    document.getElementById('auth-step-1').classList.add('hidden');
    document.getElementById('auth-step-2').classList.remove('hidden');
    
    document.getElementById('reg-id').value = clienteAtual.id;
    document.getElementById('reg-doc').value = clienteAtual.documento;
    document.getElementById('reg-nome').value = clienteAtual.nome;
    document.getElementById('reg-telefone').value = clienteAtual.telefone;
    
    mudarTipoAuth(clienteAtual.tipo_pessoa);
    if(clienteAtual.tipo_pessoa === 'PJ') {
        document.getElementById('reg-gestor').value = clienteAtual.nome_gestor || '';
        document.getElementById('reg-tel-gestor').value = clienteAtual.telefone_gestor || '';
    }
};

window.salvarClienteBase = async function(e) {
    e.preventDefault();
    const btn = document.getElementById('btn-salvar-auth');
    btn.innerText = 'A gravar...'; btn.disabled = true;

    const id = document.getElementById('reg-id').value;
    const tipo = document.getElementById('reg-tipo').value;
    
    const obj = {
        tipo_pessoa: tipo,
        documento: document.getElementById('reg-doc').value,
        nome: document.getElementById('reg-nome').value,
        telefone: document.getElementById('reg-telefone').value,
        nome_gestor: tipo === 'PJ' ? document.getElementById('reg-gestor').value : null,
        telefone_gestor: tipo === 'PJ' ? document.getElementById('reg-tel-gestor').value : null
    };

    try {
        let savedData;
        if(id) {
            const { data, error } = await window.supabaseClient.from('clientes').update(obj).eq('id', id).select().single();
            if(error) throw error; savedData = data;
        } else {
            const { data, error } = await window.supabaseClient.from('clientes').insert([obj]).select().single();
            if(error) throw error; savedData = data;
        }
        
        clienteAtual = savedData;
        localStorage.setItem('clienteLogadoHortifruti', JSON.stringify(savedData));
        atualizarUICliente();
        document.getElementById('modal-auth-cliente').classList.add('hidden');
        mostrarToast("Perfil guardado com sucesso!");
    } catch(err) { 
        console.error(err); 
        mostrarToast("Erro ao guardar. Tente novamente."); 
    }
    
    btn.innerText = 'Salvar Meu Perfil'; btn.disabled = false;
};

window.sairPerfil = function() {
    clienteAtual = null;
    localStorage.removeItem('clienteLogadoHortifruti');
    atualizarUICliente();
    document.getElementById('modal-auth-cliente').classList.add('hidden');
    mostrarToast("Sessão terminada.");
    document.getElementById('lista-meus-pedidos').innerHTML = '<p class="text-center text-gray-500 py-10 font-medium bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">Identifique-se no perfil para ver o seu histórico na nuvem ou faça o seu primeiro pedido.</p>';
};

// ==========================================
// CONFIGURAÇÕES DA LOJA E VITRINE
// ==========================================
async function verificarAdmin() {
    const { data: { session } } = await window.supabaseClient.auth.getSession();
    if (session) document.getElementById('btn-admin').classList.remove('hidden');
}

async function carregarConfiguracoes() {
    const { data } = await window.supabaseClient.from('configuracoes').select('*').eq('id', 1).single();
    if (data) {
        configsLoja = data; document.title = data.nome_loja; document.getElementById('nome-loja').innerText = data.nome_loja;
        const bEnt = document.getElementById('box-entrega'), bRet = document.getElementById('box-retirada');
        if(!data.aceita_entrega) bEnt.classList.add('hidden');
        if(!data.aceita_retirada) bRet.classList.add('hidden');
        if(data.aceita_entrega) document.getElementById('tipo-entrega').checked = true; else if (data.aceita_retirada) document.getElementById('tipo-retirada').checked = true;
        const boxMetrica = document.getElementById('container-metrica-global');
        if (data.modo_venda && data.modo_venda !== 'ambos') { boxMetrica.classList.add('hidden'); metricaGlobal = data.modo_venda; } else { boxMetrica.classList.remove('hidden'); }
        if (data.logo_url) { 
            document.getElementById('logo-loja').src = data.logo_url; document.getElementById('logo-loja').classList.remove('hidden'); 
            document.getElementById('dynamic-favicon').href = data.logo_url; 
            const appleIcon = document.getElementById('pwa-apple-icon'); if(appleIcon) appleIcon.href = data.logo_url;
            const manifestDinamico = { name: data.nome_loja, short_name: "App", description: "App de compras", start_url: "/index.html", display: "standalone", background_color: "#f9fafb", theme_color: "#16a34a", orientation: "portrait", icons: [ { src: data.logo_url, sizes: "192x192", type: "image/png" }, { src: data.logo_url, sizes: "512x512", type: "image/png" } ] };
            const blob = new Blob([JSON.stringify(manifestDinamico)], { type: 'application/json' });
            const manifestLink = document.getElementById('pwa-manifest'); if(manifestLink) manifestLink.href = URL.createObjectURL(blob);
        }
    }
}

async function carregarCategorias() {
    const { data } = await window.supabaseClient.from('categorias').select('*').order('nome');
    if (!data) return;
    const container = document.getElementById('container-categorias');
    data.forEach(cat => {
        const btn = document.createElement('button'); btn.onclick = () => filtrarCategoria(cat.id); btn.id = `cat-${cat.id}`; btn.className = 'cat-btn shrink-0 bg-white border border-gray-200 text-gray-500 px-5 py-1.5 rounded-full font-bold text-sm shadow-sm transition'; btn.innerText = cat.nome;
        container.appendChild(btn);
    });
}

window.filtrarCategoria = function(categoriaId) {
    document.querySelectorAll('.cat-btn').forEach(btn => { btn.classList.remove('bg-green-600', 'text-white', 'border-transparent'); btn.classList.add('bg-white', 'text-gray-500', 'border-gray-200'); });
    const activeBtn = categoriaId ? document.getElementById(`cat-${categoriaId}`) : document.getElementById('cat-all');
    if(activeBtn) { activeBtn.classList.remove('bg-white', 'text-gray-500', 'border-gray-200'); activeBtn.classList.add('bg-green-600', 'text-white', 'border-transparent'); }
    const filtrados = categoriaId && categoriaId !== 'all' ? produtosCompletos.filter(p => p.categoria_id === categoriaId) : produtosCompletos;
    renderizarGridProdutos(filtrados);
};

async function carregarCatalogo() {
    const { data } = await window.supabaseClient.from('produtos').select('*').order('nome');
    if(data) { produtosCompletos = data; renderizarGridProdutos(produtosCompletos); }
}

function renderizarGridProdutos(produtos) {
    const grid = document.getElementById('grid-produtos');
    if (produtos.length === 0) return grid.innerHTML = '<p class="col-span-full text-center text-gray-400 py-10 font-bold">Nenhum produto nesta categoria.</p>';
    
    grid.innerHTML = produtos.map(p => {
        const isPesoNat = p.tipo_venda === 'peso';
        let metricaAtual = 'un';
        if (isPesoNat) { if (configsLoja.modo_venda && configsLoja.modo_venda !== 'ambos') metricaAtual = configsLoja.modo_venda; else metricaAtual = metricasLocais[p.id] || metricaGlobal; }
        const pesoMedio = parseFloat(p.peso_medio) || 0.1; 
        const precoCalculado = metricaAtual === 'un' && isPesoNat ? (p.preco_base * pesoMedio) : p.preco_base;
        const step = metricaAtual === 'kg' ? '0.1' : '1';
        const txtMedida = metricaAtual === 'kg' ? 'kg' : 'un';
        const isEstimado = (metricaAtual === 'un' && isPesoNat);

        let htmlToggle = '';
        if (isPesoNat && (!configsLoja.modo_venda || configsLoja.modo_venda === 'ambos')) {
            htmlToggle = `<div class="flex bg-gray-100 rounded p-1 mb-2"><button onclick="mudarMetricaLocal('${p.id}', 'kg')" class="flex-1 text-[10px] md:text-xs font-bold rounded py-1 transition ${metricaAtual==='kg'?'bg-white shadow text-green-700':'text-gray-500'}">Kg</button><button onclick="mudarMetricaLocal('${p.id}', 'un')" class="flex-1 text-[10px] md:text-xs font-bold rounded py-1 transition ${metricaAtual==='un'?'bg-white shadow text-green-700':'text-gray-500'}">Un</button></div>`;
        }

        return `<div class="bg-white rounded-xl shadow-sm border border-gray-100 flex flex-col overflow-hidden ${p.em_estoque?'':'opacity-50 grayscale pointer-events-none'}"><div class="aspect-square bg-gray-50 relative"><img src="${p.imagem_url||'https://via.placeholder.com/150'}" class="w-full h-full object-cover"></div><div class="p-2 flex flex-col flex-1 justify-between"><div><h3 class="text-[11px] md:text-sm font-bold text-gray-800 leading-tight line-clamp-2 h-8">${p.nome}</h3>${htmlToggle}<p class="text-green-600 font-black text-xs md:text-sm">${isEstimado?'~ ':''}R$ ${precoCalculado.toFixed(2)}<span class="text-[9px] text-gray-400 font-normal">/${txtMedida}</span></p></div><div class="mt-2 flex gap-1 items-center"><input type="number" id="qtd-${p.id}" min="${step}" step="${step}" value="${step}" class="w-full bg-gray-50 border border-gray-200 text-center text-xs font-bold rounded p-1.5 outline-none focus:ring-1 focus:ring-green-500"><button onclick="addCarrinho('${p.id}','${p.nome}',${precoCalculado},'${txtMedida}', ${isEstimado})" class="bg-green-600 text-white rounded p-1.5 shadow-sm hover:bg-green-700 w-8 h-8 flex items-center justify-center shrink-0 transition"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M12 4v16m8-8H4"/></svg></button></div></div></div>`;
    }).join('');
}

// ==========================================
// CARRINHO E CHECKOUT
// ==========================================
function atualizarContador() { document.getElementById('contador-carrinho-desktop').innerText = carrinho.length; document.getElementById('contador-carrinho-mobile').innerText = carrinho.length; }

window.addCarrinho = function(id, nome, precoCalculado, txtMedida, isEstimado) {
    const q = parseFloat(document.getElementById(`qtd-${id}`).value);
    if (q <= 0 || isNaN(q)) return mostrarToast("Quantidade inválida");
    const i = carrinho.findIndex(x => x.id === id && x.tipo_venda === txtMedida); 
    if (i > -1) carrinho[i].quantidade += q; else carrinho.push({ id, nome, preco_base: precoCalculado, tipo_venda: txtMedida, quantidade: q, is_estimado: isEstimado });
    window.salvarCarrinho(); atualizarContador(); 
    let msgQtd = (txtMedida === 'kg' && q < 1) ? (q * 1000) + 'g' : q + ' ' + txtMedida;
    mostrarToast(`${msgQtd} de ${nome} adicionado`);
};

window.removerDoCarrinho = function(i) { const removido = carrinho[i].nome; carrinho.splice(i, 1); window.salvarCarrinho(); atualizarContador(); renderizarCarrinho(); mostrarToast(`${removido} removido`); };

window.abrirModalLimparCarrinho = function() { document.getElementById('modal-confirm-limpar').classList.remove('hidden'); };
window.confirmarLimparCarrinho = function() { carrinho = []; window.salvarCarrinho(); atualizarContador(); renderizarCarrinho(); document.getElementById('modal-confirm-limpar').classList.add('hidden'); mostrarToast('Carrinho esvaziado'); };

window.abrirEditarItem = function(index) {
    itemEditandoIndex = index; const item = carrinho[index];
    document.getElementById('edit-item-nome').innerText = item.nome; document.getElementById('edit-item-preco').innerText = `R$ ${item.preco_base.toFixed(2)} / ${item.tipo_venda}`;
    const inputQtd = document.getElementById('edit-item-qtd'); inputQtd.value = item.quantidade; inputQtd.step = item.tipo_venda === 'kg' ? '0.1' : '1'; inputQtd.min = item.tipo_venda === 'kg' ? '0.1' : '1';
    document.getElementById('edit-item-medida').innerText = item.tipo_venda; document.getElementById('modal-editar-item').classList.remove('hidden');
};

window.salvarEdicaoItem = function() {
    if(itemEditandoIndex === -1) return;
    const item = carrinho[itemEditandoIndex]; const novaQtd = parseFloat(document.getElementById('edit-item-qtd').value);
    if(novaQtd <= 0 || isNaN(novaQtd)) return mostrarToast("Quantidade inválida.");
    item.quantidade = novaQtd; window.salvarCarrinho(); atualizarContador(); renderizarCarrinho();
    document.getElementById('modal-editar-item').classList.add('hidden');
    let msgQtd = (item.tipo_venda === 'kg' && novaQtd < 1) ? (novaQtd * 1000) + 'g' : novaQtd + ' ' + item.tipo_venda;
    mostrarToast(`${item.nome} atualizado para ${msgQtd}`); itemEditandoIndex = -1;
};

function renderizarCarrinho() {
    const ls = document.getElementById('lista-carrinho'), area = document.getElementById('area-checkout'), btnLimpar = document.getElementById('btn-limpar-carrinho');
    if (carrinho.length === 0) { ls.innerHTML = '<p class="text-center text-gray-400 py-10 font-bold">Carrinho Vazio</p>'; area.classList.add('hidden'); if(btnLimpar) btnLimpar.classList.add('hidden'); return; }
    area.classList.remove('hidden'); if(btnLimpar) btnLimpar.classList.remove('hidden');
    let temEstimativa = false;
    ls.innerHTML = carrinho.map((item, index) => {
        if(item.is_estimado) temEstimativa = true; const prefixo = item.is_estimado ? '~ ' : '';
        return `<div class="bg-white p-3 rounded-xl shadow-sm border border-gray-100 flex justify-between items-center"><div><h4 class="font-bold text-gray-800 text-sm leading-tight">${item.nome}</h4><p class="text-xs text-gray-500 font-medium mt-1">${item.quantidade} ${item.tipo_venda} x R$ ${item.preco_base.toFixed(2)}</p></div><div class="flex items-center gap-1.5 shrink-0 pl-2"><span class="font-black text-gray-900 text-sm mr-1">${prefixo}R$ ${(item.quantidade * item.preco_base).toFixed(2)}</span><button onclick="abrirEditarItem(${index})" class="text-blue-500 p-1.5 bg-blue-50 rounded-lg shadow-sm hover:bg-blue-100 transition" title="Editar"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg></button><button onclick="removerDoCarrinho(${index})" class="text-red-500 p-1.5 bg-red-50 rounded-lg shadow-sm hover:bg-red-100 transition" title="Remover"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg></button></div></div>`;
    }).join('');
    if(temEstimativa) document.getElementById('aviso-estimativa').classList.remove('hidden'); else document.getElementById('aviso-estimativa').classList.add('hidden');
    window.atualizarResumoCheckout(temEstimativa);
}

window.atualizarResumoCheckout = function(temEstimativa = false) {
    const isEntrega = document.getElementById('tipo-entrega').checked;
    const taxa = isEntrega ? configsLoja.taxa_entrega : configsLoja.taxa_retirada;
    const min = isEntrega ? configsLoja.minimo_entrega : configsLoja.minimo_retirada;
    document.getElementById('resumo-tipo-taxa').innerText = isEntrega ? 'Entrega' : 'Separação';
    const subtotal = carrinho.reduce((acc, item) => acc + (item.quantidade * item.preco_base), 0); const total = subtotal + taxa;
    const pref = temEstimativa ? '~ ' : '';
    document.getElementById('resumo-subtotal').innerText = `${pref}R$ ${subtotal.toFixed(2)}`; document.getElementById('resumo-taxa').innerText = `R$ ${taxa.toFixed(2)}`; document.getElementById('resumo-total').innerText = `${pref}R$ ${total.toFixed(2)}`;
    const reqEnd = ['cliente-cep','cliente-numero','cliente-logradouro','cliente-bairro','cliente-cidade'];
    const btn = document.getElementById('btn-finalizar'); const aviso = document.getElementById('aviso-minimo');
    if(isEntrega) { document.getElementById('area-endereco').classList.remove('hidden'); reqEnd.forEach(id => document.getElementById(id).required = true); } 
    else { document.getElementById('area-endereco').classList.add('hidden'); reqEnd.forEach(id => document.getElementById(id).required = false); }
    if (subtotal < min) { btn.disabled = true; btn.classList.add('opacity-50'); aviso.innerText = `Mínimo em produtos: R$ ${min.toFixed(2)}`; aviso.classList.remove('hidden'); } else { btn.disabled = false; btn.classList.remove('opacity-50'); aviso.classList.add('hidden'); }
};

window.buscarCep = async function() {
    const cep = document.getElementById('cliente-cep').value.replace(/\D/g, '');
    if (cep.length === 8) { try { const d = await (await fetch(`https://viacep.com.br/ws/${cep}/json/`)).json(); if(!d.erro) { document.getElementById('cliente-logradouro').value = d.logradouro; document.getElementById('cliente-bairro').value = d.bairro; document.getElementById('cliente-cidade').value = d.localidade; document.getElementById('cliente-numero').focus(); } } catch(e) {} }
};

window.finalizarCompra = async function(event) {
    event.preventDefault(); 
    const btnSubmit = document.getElementById('btn-finalizar'); btnSubmit.innerText = 'A processar...'; btnSubmit.disabled = true;

    const isEntrega = document.getElementById('tipo-entrega').checked;
    const nome = document.getElementById('cliente-nome').value, pag = document.getElementById('cliente-pagamento').value;
    const zap = document.getElementById('cliente-whatsapp').value;
    let morada = 'Retirada na Loja';
    if(isEntrega) morada = `${document.getElementById('cliente-logradouro').value}, ${document.getElementById('cliente-numero').value} - ${document.getElementById('cliente-bairro').value}, ${document.getElementById('cliente-cidade').value} - CEP: ${document.getElementById('cliente-cep').value}`;
    
    const subtotal = carrinho.reduce((acc, item) => acc + (item.quantidade * item.preco_base), 0);
    const taxa = isEntrega ? configsLoja.taxa_entrega : configsLoja.taxa_retirada; const totalGeral = subtotal + taxa;

    const novoPedido = { 
        cliente_id: clienteAtual ? clienteAtual.id : null,
        nome_cliente: nome, cpf_cnpj: document.getElementById('cliente-cpf').value, telefone_cliente: zap, 
        tipo_pedido: isEntrega ? 'entrega' : 'retirada', taxa_cobrada: taxa,
        cep: isEntrega ? document.getElementById('cliente-cep').value : null, logradouro: isEntrega ? document.getElementById('cliente-logradouro').value : null, numero: isEntrega ? document.getElementById('cliente-numero').value : null, bairro: isEntrega ? document.getElementById('cliente-bairro').value : null, cidade: isEntrega ? document.getElementById('cliente-cidade').value : null,
        endereco_entrega: morada, total: totalGeral, status: 'pendente', observacoes: `Pagamento: ${pag}` 
    };

    const { data: pd, error: err } = await window.supabaseClient.from('pedidos').insert([novoPedido]).select().single();
    if (err) { mostrarToast("Erro. Verifique a sua conexão."); btnSubmit.innerText = 'Enviar Encomenda'; btnSubmit.disabled = false; return; }

    const itensGravar = carrinho.map(item => ({ pedido_id: pd.id, produto_id: item.id, nome_produto: item.nome, tipo_venda: item.tipo_venda, quantidade: item.quantidade, preco_unitario: item.preco_base, subtotal: item.quantidade * item.preco_base }));
    await window.supabaseClient.from('itens_pedido').insert(itensGravar);

    let ids = JSON.parse(localStorage.getItem('meusPedidosHortifruti')) || []; ids.push(pd.id); localStorage.setItem('meusPedidosHortifruti', JSON.stringify(ids));

    let txt = `*Novo Pedido - ${document.getElementById('nome-loja').innerText}* 🥦\n\n*Cod:* ${pd.id.split('-')[0]}\n*Tipo:* ${isEntrega?'Entrega':'Retirada'}\n*Cliente:* ${nome}\n\n*Resumo:*\n`;
    carrinho.forEach(item => { txt += `• ${item.nome} - ${item.quantidade}${item.tipo_venda} = *R$ ${(item.quantidade * item.preco_base).toFixed(2)}*\n`; });
    txt += `\n*Taxa:* R$ ${taxa.toFixed(2)}\n*Total Estimado:* R$ ${totalGeral.toFixed(2)}\n*Pgto:* ${pag}\n\n_O total exato será confirmado após pesagem da loja._`;

    carrinho = []; window.salvarCarrinho(); atualizarContador(); document.getElementById('form-checkout').reset(); btnSubmit.innerText = 'Enviar Encomenda'; btnSubmit.disabled = false;
    mudarAbaCliente('pedidos');
    
    let zapRaw = configsLoja.telefone_whatsapp ? configsLoja.telefone_whatsapp.replace(/\D/g, '') : '';
    let zapFinal = zapRaw.startsWith('55') ? zapRaw : '55' + zapRaw;
    window.open(`https://wa.me/${zapFinal}?text=${encodeURIComponent(txt)}`, '_blank');
};

async function carregarMeusPedidos() {
    const lista = document.getElementById('lista-meus-pedidos');
    let q = window.supabaseClient.from('pedidos').select('*').order('created_at', {ascending: false});
    let historicoIds = [];
    
    if(clienteAtual) {
        q = q.eq('cliente_id', clienteAtual.id);
    } else {
        const idsLocais = JSON.parse(localStorage.getItem('meusPedidosHortifruti')) || [];
        if(idsLocais.length === 0) return lista.innerHTML = '<p class="text-center text-gray-500 py-10 font-medium bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">Identifique-se no perfil para ver o seu histórico na nuvem ou faça o seu primeiro pedido.</p>';
        q = q.in('id', idsLocais);
    }

    const { data } = await q;
    if(!data || data.length === 0) return lista.innerHTML = '<p class="text-center text-gray-500 py-10 font-medium bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">Nenhum pedido encontrado na base de dados.</p>';

    historicoIds = data.map(d => d.id);

    lista.innerHTML = data.map(p => {
        const cStatus = {'pendente':'bg-yellow-100 text-yellow-800','aceito':'bg-blue-100 text-blue-800','separacao':'bg-indigo-100 text-indigo-800', 'pronto':'bg-teal-100 text-teal-800', 'em_rota':'bg-purple-100 text-purple-800','entregue':'bg-green-100 text-green-800','cancelado':'bg-red-100 text-red-800'};
        const tStatus = {'pendente':'Aguardando','aceito':'Aceito','separacao':'Em Separação','pronto':'Pronto p/ Retirar','em_rota':'A Caminho','entregue': p.tipo_pedido==='retirada'?'Retirado':'Entregue','cancelado':'Cancelado'};
        const dt = new Date(p.created_at).toLocaleDateString('pt-PT', {day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit'});
        
        let zapRaw = configsLoja.telefone_whatsapp ? configsLoja.telefone_whatsapp.replace(/\D/g, '') : '';
        let zapFinal = zapRaw.startsWith('55') ? zapRaw : '55' + zapRaw;
        let msgZap = encodeURIComponent(`Olá! Gostaria de consultar informações sobre o meu pedido #${p.id.split('-')[0]}.`);
        let btnZap = zapFinal ? `<a href="https://wa.me/${zapFinal}?text=${msgZap}" target="_blank" class="flex items-center justify-center bg-green-500 text-white w-[38px] h-[38px] rounded-lg ml-2 hover:bg-green-600 transition shadow-sm shrink-0" title="Falar com a loja"><svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51h-.57c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg></a>` : '';

        let btnAcao = `<button onclick="abrirDetalhesCliente('${p.id}', ${p.total}, '${p.observacoes}', ${p.taxa_cobrada}, '${p.tipo_pedido}')" class="text-sm bg-gray-100 hover:bg-gray-200 text-gray-800 px-4 h-[38px] rounded-lg font-bold transition flex-1">Detalhes</button>`;
        if(p.status === 'entregue' || p.status === 'cancelado') btnAcao += `<button onclick="window.refazerPedido('${p.id}')" class="text-sm bg-green-600 hover:bg-green-700 text-white px-4 h-[38px] rounded-lg font-bold transition ml-2 flex-1 shadow-sm">Refazer</button>`;

        return `<div class="bg-white p-4 rounded-xl shadow-sm border border-gray-100"><div class="flex justify-between items-start mb-3 border-b pb-3"><div><p class="text-[10px] font-black text-gray-400 uppercase">#${p.id.split('-')[0]} • ${p.tipo_pedido}</p><p class="font-bold text-gray-800">${dt}</p></div><span class="px-2 py-1 rounded text-[10px] font-black uppercase ${cStatus[p.status]||'bg-gray-100'}">${tStatus[p.status]||p.status}</span></div><div class="flex justify-between items-center mb-3"><span class="text-gray-500 text-sm font-medium">Total Final:</span><span class="font-black text-lg text-gray-900">R$ ${p.total.toFixed(2)}</span></div><div class="flex justify-between items-center w-full">${btnAcao}${btnZap}</div></div>`;
    }).join('');

    if(!realtimeConectado) {
        window.supabaseClient.channel('meus-pedidos-rt').on('postgres_changes', {event:'UPDATE', schema:'public', table:'pedidos'}, (payload) => { if(historicoIds.includes(payload.new.id)) carregarMeusPedidos(); }).subscribe();
        realtimeConectado = true; document.getElementById('status-conexao').classList.remove('hidden');
    }
}

window.abrirDetalhesCliente = async function(id, total, obs, taxa, tipo) {
    document.getElementById('modal-detalhes-cliente').classList.remove('hidden');
    const div = document.getElementById('conteudo-detalhes-cliente'); div.innerHTML = '<p class="text-center py-5 animate-pulse text-gray-500">A procurar recibo...</p>';
    document.getElementById('detalhes-cod-cliente').innerText = `PEDIDO #${id.split('-')[0]}`;
    
    const { data } = await window.supabaseClient.from('itens_pedido').select('*').eq('pedido_id', id);
    if(data) {
        let html = data.map(i => `<div class="bg-gray-50 p-3 rounded-xl border border-gray-100 flex justify-between items-center"><div><p class="font-bold text-gray-800 text-sm">${i.nome_produto}</p><p class="text-xs text-gray-500 font-medium">${i.quantidade} ${i.tipo_venda} x R$ ${i.preco_unitario.toFixed(2)}</p></div><p class="font-black text-gray-900">R$ ${i.subtotal.toFixed(2)}</p></div>`).join('');
        html += `<div class="text-right text-sm text-gray-500 mt-2 font-bold">Taxa de ${tipo}: R$ ${(taxa||0).toFixed(2)}</div>`;
        div.innerHTML = html; document.getElementById('detalhes-pag-cliente').innerText = obs || ''; document.getElementById('detalhes-total-cliente').innerText = `R$ ${total.toFixed(2)}`;
    }
};

window.refazerPedido = async function(pedidoId) {
    const { data: itensAntigos } = await window.supabaseClient.from('itens_pedido').select('*').eq('pedido_id', pedidoId);
    let disponiveis = [], emFalta = [];
    
    itensAntigos.forEach(antigo => {
        let atual = produtosCompletos.find(p => p.nome === antigo.nome_produto);
        if (atual && atual.em_estoque) {
            let precoBase = atual.preco_base;
            if (atual.tipo_venda === 'peso' && antigo.tipo_venda === 'un') precoBase = atual.preco_base * (atual.peso_medio || 0.1);
            disponiveis.push({ id: atual.id, nome: atual.nome, preco_base: precoBase, tipo_venda: antigo.tipo_venda, quantidade: antigo.quantidade, is_estimado: (atual.tipo_venda==='peso'&&antigo.tipo_venda==='un') });
        } else emFalta.push(antigo.nome_produto);
    });

    if (emFalta.length > 0) { 
        if(!confirm(`Atenção! Os seguintes itens estão esgotados e não farão parte do carrinho:\n\n- ${emFalta.join('\n- ')}\n\nDeseja continuar com os restantes?`)) return; 
    }
    
    if (disponiveis.length === 0) return mostrarToast("Todos os itens deste pedido estão indisponíveis.");

    carrinho = disponiveis; window.salvarCarrinho(); atualizarContador();
    mostrarToast("Carrinho reconstruído!"); mudarAbaCliente('carrinho');
};

document.addEventListener('DOMContentLoaded', async () => { 
    atualizarContador(); 
    atualizarUICliente(); 
    await verificarAdmin(); 
    await carregarConfiguracoes(); 
    await carregarCategorias(); 
    await carregarCatalogo(); 
});