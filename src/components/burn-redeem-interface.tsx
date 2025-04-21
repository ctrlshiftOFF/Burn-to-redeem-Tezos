"use client"

import React, { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import Image from 'next/image'
import { useTezos, NFTToken } from '@/context/tezos-context'

// Estilos de animação para adicionar ao Tailwind
const animationStyles = `
  @keyframes fadeIn {
    0% { opacity: 0; }
    100% { opacity: 1; }
  }
  .animate-fadeIn {
    animation: fadeIn 0.5s ease-in-out;
  }
  
  @keyframes typing {
    from { width: 0 }
    to { width: 100% }
  }
  
  .typewriter-text {
    overflow: hidden;
    white-space: nowrap;
    animation: typing 0.5s steps(30, end);
  }
  
  @keyframes floatParticle {
    0% { transform: translateY(0) rotate(0deg); opacity: 1; }
    100% { transform: translateY(-20px) rotate(45deg); opacity: 0; }
  }
  
  .fire-particle {
    position: absolute;
    width: 8px;
    height: 8px;
    background: orange;
    border-radius: 50%;
    animation: floatParticle 1s ease-out forwards;
  }

  @keyframes glitchText {
    0% { transform: translate(0); }
    20% { transform: translate(-2px, 2px); }
    40% { transform: translate(-2px, -2px); }
    60% { transform: translate(2px, 2px); }
    80% { transform: translate(2px, -2px); }
    100% { transform: translate(0); }
  }

  @keyframes glitchScreen {
    0% { opacity: 1; }
    7% { opacity: 0.75; }
    10% { opacity: 1; }
    27% { opacity: 1; }
    30% { opacity: 0.25; }
    35% { opacity: 1; }
    52% { opacity: 1; }
    55% { opacity: 0.35; }
    60% { opacity: 1; }
    85% { opacity: 1; }
    90% { opacity: 0.5; }
    100% { opacity: 1; }
  }

  @keyframes glitchOffset {
    0% { transform: translate(0); }
    10% { transform: translate(-5px, 0); }
    12% { transform: translate(5px, 0); }
    20% { transform: translate(0); }
    40% { transform: translate(3px, -2px); }
    43% { transform: translate(-3px, 2px); }
    50% { transform: translate(0); }
    65% { transform: translate(-2px, -3px); }
    68% { transform: translate(2px, 3px); }
    75% { transform: translate(0); }
    90% { transform: translate(2px, -1px); }
    100% { transform: translate(0); }
  }

  @keyframes shake {
    0%, 100% { transform: translateX(0); }
    20% { transform: translateX(-2px); }
    40% { transform: translateX(2px); }
    60% { transform: translateX(-2px); }
    80% { transform: translateX(2px); }
  }

  @keyframes flickerLines {
    0%, 100% { opacity: 0; }
    50% { opacity: 0.3; }
  }

  .animate-glitch {
    animation: glitchText 0.3s linear;
  }

  .animate-glitch-severe {
    animation: glitchText 0.15s linear infinite;
  }

  .animate-screen-glitch {
    animation: glitchScreen 1.5s linear;
    position: relative;
  }

  .animate-screen-glitch::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: linear-gradient(transparent 0%, rgba(101, 255, 99, 0.2) 2%, transparent 3%);
    animation: flickerLines 0.3s linear infinite;
    pointer-events: none;
  }

  .animate-offset {
    animation: glitchOffset 0.5s linear;
  }

  .animate-shake {
    animation: shake 0.1s linear infinite;
  }
`;

export default function BurnRedeemInterface() {
  // Estados para o sistema
  const [systemPowered, setSystemPowered] = useState(false);
  const [isButtonPressed, setIsButtonPressed] = useState(false);
  const [systemMessage, setSystemMessage] = useState("SISTEMA DESLIGADO");
  const [processStatus, setProcessStatus] = useState("");
  const [displayLog, setDisplayLog] = useState<string[]>([]);
  const displayRef = useRef<HTMLDivElement>(null);
  
  // Estados de boot para cada display
  const [controlDisplayBooted, setControlDisplayBooted] = useState(false);
  const [burnDisplayBooted, setBurnDisplayBooted] = useState(false);
  const [redeemDisplayBooted, setRedeemDisplayBooted] = useState(false);
  
  // Estado para controlar glitches aleatórios no display
  const [displayGlitch, setDisplayGlitch] = useState(false);
  
  // Estados para tokens selecionados
  const [selectedBurnToken, setSelectedBurnToken] = useState<NFTToken | null>(null);
  const [selectedRedeemToken, setSelectedRedeemToken] = useState<NFTToken | null>(null);
  
  // Exemplos de NFTs para demonstração
  const exampleNFTs: NFTToken[] = [
    {
      id: "1",
      name: "Tezos Collectible #1",
      image: "https://placekitten.com/400/400?image=1"
    },
    {
      id: "2",
      name: "Tezos Art Token #2",
      image: "https://placekitten.com/400/400?image=2"
    },
    {
      id: "3",
      name: "Tezos Burn Special #3",
      image: "https://placekitten.com/400/400?image=3"
    }
  ];
  
  // Obter estado e funções do contexto Tezos
  const { 
    userAddress, 
    isConnected,
    isConnecting,
    connectWallet, 
    disconnectWallet, 
    burnableTokens,
    redeemableTokens,
    burnToken,
    error
  } = useTezos();

  // Criar um estado específico para o efeito de glitch nos textos
  const [textGlitchEffect, setTextGlitchEffect] = useState(false);

  // Adicionar mensagem ao display com efeito de digitação
  const addToDisplay = (message: string) => {
    // Verificar se a mensagem é vazia ou indefinida
    if (!message || !controlDisplayBooted) return;
    
    // Garantir que o efeito de glitch seja desativado primeiro
    setDisplayGlitch(false);
    
    // Quebrar mensagem em várias linhas, se contiver quebras de linha
    const messages = message.split('\n');
    
    // Adicionar cada linha com um atraso entre elas
    messages.forEach((line, index) => {
      setTimeout(() => {
        // Faz um pequeno som de terminal ao adicionar texto (opcional)
        if (typeof window !== 'undefined' && systemPowered) {
          try {
            const beep = new Audio('data:audio/wav;base64,UklGRl9vT19XQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YU');
            beep.volume = 0.05;
            beep.play().catch(() => {}); // Ignorar erros de autoplay
          } catch (e) {
            // Ignorar erros de áudio
          }
        }
        
        // Adiciona a nova mensagem com um objeto que inclui o texto e um estado para animação de digitação
        setDisplayLog(prevLogs => [...prevLogs, line].slice(-20));
        
        // Adiciona efeito de glitch ocasional quando mensagens são adicionadas
        if (Math.random() < 0.2) { // 20% de chance
          setTimeout(() => {
            setDisplayGlitch(true);
            setTimeout(() => {
              setDisplayGlitch(false);
            }, 100);
          }, 200); // Atraso para o glitch após o texto aparecer
        }
        
        // Scroll para o final do display
        setTimeout(() => {
          if (displayRef.current) {
            displayRef.current.scrollTop = displayRef.current.scrollHeight;
          }
        }, 50);
      }, index * 500); // 500ms de atraso entre cada linha
    });
  };

  // Função para ligar/desligar o sistema + conectar wallet
  const toggleSystemPower = async () => {
    if (!systemPowered) {
      // Ligando o sistema
      setSystemMessage("INICIANDO SISTEMA...");
      setDisplayLog([]);
      setIsButtonPressed(true);
      
      setTimeout(() => {
        setIsButtonPressed(false);
        setSystemPowered(true);
        setSystemMessage("CONECTANDO...");
        
        // Sequência de boot para o painel de controle
        setTimeout(() => {
          addToDisplay("INICIANDO SISTEMA...");
          
          setTimeout(() => {
            addToDisplay("VERIFICANDO HARDWARE...");
            
            setTimeout(() => {
              addToDisplay("OK");
              
              setTimeout(() => {
                addToDisplay("CARREGANDO MÓDULOS...");
                
                setTimeout(() => {
                  addToDisplay("MÓDULO DE CONTROLE: OK");
                  
                  setTimeout(() => {
                    setControlDisplayBooted(true);
                    addToDisplay("SISTEMA DE CONTROLE PRONTO");
                    
                    // Iniciar boot do display de burn
                    setTimeout(() => {
                      setBurnDisplayBooted(true);
                      
                      // Iniciar boot do display de redeem
                      setTimeout(() => {
                        setRedeemDisplayBooted(true);
            
                        // Integração automática de conectar wallet
                        if (!isConnected) {
                          addToDisplay("INICIALIZANDO CONEXÃO...");
                          
                          setTimeout(() => {
                            addToDisplay("DETECTANDO CARTEIRAS...");
                            
                            setTimeout(() => {
                              addToDisplay("SOLICITANDO AUTORIZAÇÃO...");
                              
                              // Aviso sobre o processo de burn ser irreversível
                              setTimeout(() => {
                                addToDisplay("AVISO: PROCESSO DE QUEIMA IRREVERSÍVEL");
                                
                                setTimeout(() => {
                                  // Tentar conectar wallet
                                  connectWallet()
                                    .then(() => {
                                      // Sucesso será tratado pelo useEffect que observa isConnected
                                    })
                                    .catch((err) => {
                                      addToDisplay("FALHA NA CONEXÃO COM WALLET");
                                    });
                                }, 1500);
                              }, 1000);
                            }, 1000);
                          }, 1000);
                        } else {
                          // Já está conectado
                          addToDisplay("WALLET JÁ CONECTADA");
                          
                          setTimeout(() => {
                            addToDisplay("SISTEMA OPERACIONAL");
                            
                            setTimeout(() => {
                              addToDisplay("AGUARDANDO TOKEN...");
                            }, 800);
                          }, 800);
                        }
                      }, 800);
                    }, 800);
                  }, 800);
                }, 800);
              }, 800);
            }, 800);
          }, 500);
        }, 1000);
      }, 1000);
    } else {
      // Desligando o sistema
      setIsButtonPressed(true);
      setSystemMessage("DESLIGANDO...");
      addToDisplay("DESLIGANDO SISTEMA...");
      
      setTimeout(() => {
        setIsButtonPressed(false);
        setSystemPowered(false);
        
        // Desconectar wallet ao desligar o sistema
        if (isConnected) {
          disconnectWallet();
        }
        
        // Resetar estados de boot
        setControlDisplayBooted(false);
        setBurnDisplayBooted(false);
        setRedeemDisplayBooted(false);
        
        setSystemMessage("SISTEMA DESLIGADO");
        // Resetar estado dos processos
        setSelectedBurnToken(null);
        setSelectedRedeemToken(null);
        // Limpar o display
        setDisplayLog([]);
      }, 1000);
    }
  };

  // Iniciar o processo de queima
  const startProcess = async () => {
    if (!systemPowered || !isConnected || !selectedBurnToken) {
      addToDisplay("ERRO: SISTEMA NÃO ESTÁ PRONTO");
      return;
    }
    
    // Ativar glow no botão vermelho quando clicado
    setProcessStatus("burning");
    
    // Iniciar processo de burn
    addToDisplay("INICIANDO PROCESSO DE QUEIMA...");
    
    setTimeout(() => {
      addToDisplay(`TOKEN: #${selectedBurnToken.id}`);
      
      setTimeout(() => {
        addToDisplay("PREPARANDO TRANSAÇÃO...");
        
        try {
          setTimeout(() => {
            // Solicita explicitamente a assinatura da transação
            addToDisplay("SOLICITANDO ASSINATURA...");
            
            setTimeout(() => {
              addToDisplay("CONFIRME NA SUA WALLET");
              
              setTimeout(async () => {
                // Certifique-se de que o token ID seja passado corretamente
                try {
                  await burnToken(selectedBurnToken.id);
                  
                  addToDisplay("ASSINATURA CONFIRMADA!");
                  
                  setTimeout(() => {
                    addToDisplay("TRANSMITINDO TRANSAÇÃO...");
                    
                    setTimeout(() => {
                      addToDisplay("AGUARDANDO CONFIRMAÇÃO...");
                      
                      // Simular tempo de confirmação da blockchain
                      setTimeout(() => {
                        addToDisplay("TRANSAÇÃO CONFIRMADA!");
                        
                        setTimeout(() => {
                          addToDisplay("QUEIMA CONCLUÍDA!");
                          
                          setTimeout(() => {
                            addToDisplay("RECEBENDO RECOMPENSA...");
                            
                            setTimeout(() => {
                              addToDisplay("PROCESSO FINALIZADO");
                              
                              setTimeout(() => {
                                addToDisplay("AGUARDANDO COMANDO");
                                // Desativar glow do botão vermelho após concluir
                                setProcessStatus("");
                              }, 1000);
                            }, 1000);
                          }, 1000);
                        }, 1000);
                      }, 2000);
                    }, 1000);
                  }, 1000);
                } catch (err) {
                  console.error("Erro na transação:", err);
                  addToDisplay("ERRO: FALHA NO PROCESSO");
                  
                  setTimeout(() => {
                    addToDisplay("TRANSAÇÃO CANCELADA");
                    
                    setTimeout(() => {
                      addToDisplay("AGUARDANDO COMANDO");
                      // Desativar glow do botão vermelho em caso de erro
                      setProcessStatus("");
                    }, 1000);
                  }, 1000);
                }
              }, 1000);
            }, 1000);
          }, 1000);
        } catch (err) {
          console.error("Erro na preparação:", err);
          addToDisplay("ERRO: FALHA NA PREPARAÇÃO");
          setProcessStatus("");
        }
      }, 1000);
    }, 1000);
  };

  // Atualizar a mensagem do sistema quando o estado de conexão mudar
  useEffect(() => {
    if (!systemPowered) return;
    
    if (isConnecting) {
      addToDisplay("SOLICITANDO CONEXÃO...");
    } else if (isConnected && userAddress) {
      addToDisplay("CONEXÃO ESTABELECIDA");
      
      setTimeout(() => {
        const addressShort = userAddress.substring(0, 6) + "..." + userAddress.substring(userAddress.length - 4);
        addToDisplay("WALLET: " + addressShort);
        
        setTimeout(() => {
          addToDisplay("VERIFICANDO TOKENS...");
          
          setTimeout(() => {
            if (burnableTokens.length > 0) {
              addToDisplay(`${burnableTokens.length} TOKENS DISPONÍVEIS`);
            } else {
              addToDisplay("NENHUM TOKEN DISPONÍVEL");
            }
            
            setTimeout(() => {
              addToDisplay("SISTEMA OPERACIONAL");
              
              setTimeout(() => {
                addToDisplay("AGUARDANDO COMANDO");
              }, 800);
            }, 800);
          }, 1000);
        }, 800);
      }, 800);
    } else if (error) {
      addToDisplay(`ERRO: ${error}`);
    }
  }, [isConnected, isConnecting, userAddress, error, burnableTokens, systemPowered]);

  // Adicionar um useEffect para o efeito de glitch ocasional
  useEffect(() => {
    if (!systemPowered) return;
    
    // Função para gerar glitches aleatórios
    const glitchInterval = setInterval(() => {
      const shouldGlitch = Math.random() < 0.2; // 20% de chance de glitch
      if (shouldGlitch) {
        setDisplayGlitch(true);
        // Desligar o glitch após um curto período
        setTimeout(() => {
          setDisplayGlitch(false);
        }, 150 + Math.random() * 200); // Entre 150-350ms
      }
    }, 3000); // Verifica a cada 3 segundos
    
    return () => clearInterval(glitchInterval);
  }, [systemPowered]);

  // Adicionar um useEffect para o efeito de glitch nos textos
  useEffect(() => {
    if (!systemPowered) return;
    
    // Função para gerar glitches aleatórios nos textos
    const textGlitchInterval = setInterval(() => {
      const shouldGlitch = Math.random() < 0.15; // 15% de chance de glitch
      if (shouldGlitch) {
        setTextGlitchEffect(true);
        // Desligar o glitch após um curto período
        setTimeout(() => {
          setTextGlitchEffect(false);
        }, 150);
      }
    }, 3000);
    
    return () => clearInterval(textGlitchInterval);
  }, [systemPowered]);

  return (
    <div className="flex flex-col items-center justify-center w-full min-h-screen bg-black relative overflow-hidden">
      {/* Estilos CSS para animações */}
      <style>{animationStyles}</style>
      
      {/* Background com a nova imagem - sem gradientes ou overlays */}
      <div className="absolute inset-0 bg-black opacity-80 z-0"></div>
      <div 
        className="absolute inset-0 z-10 bg-cover bg-center" 
        style={{ 
          backgroundImage: 'url("/toxic-img.jpg")',
          backgroundSize: 'cover',
          backgroundPosition: 'center center',
          backgroundRepeat: 'no-repeat',
          width: '100vw',
          height: '100vh'
        }}
      ></div>
      
      {/* Container principal com layout ajustado */}
      <div className="flex flex-col items-center justify-center w-full max-w-7xl z-20 p-6 gap-10">
        {/* Título principal */}
        
        {/* Conteúdo principal com todos os painéis centralmente alinhados */}
        <div className="flex flex-row items-start justify-center w-full gap-8">
          {/* Painel de controle à esquerda: Display e botões */}
          <div className="w-1/3 bg-zinc-800 rounded-lg border-2 border-zinc-600 p-6 relative transform skew-x-2 shadow-xl h-[450px] flex flex-col">
            <div className="absolute top-3 left-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500"></div>
            <div className="absolute top-3 right-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500"></div>
            <div className="absolute bottom-3 left-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500"></div>
            <div className="absolute bottom-3 right-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500"></div>
            
            {/* Display digital estilo LCD verde com altura fixa */}
            <div className={`w-full border-4 border-zinc-800 rounded-lg p-0 font-mono h-[260px] flex flex-col relative overflow-hidden shadow-lg mb-4 flex-shrink-0 ${
              systemPowered ? '' : 'bg-zinc-900'
            } ${displayGlitch || textGlitchEffect ? 'animate-glitch' : ''}`}>
              {/* Estrutura do LCD */}
              {systemPowered && (
                <>
                  <div className="absolute inset-0 bg-[#126d12] pointer-events-none"></div>
                  
                  {/* Efeito de textura de LCD */}
                  <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,50,0,0.1)_1px,transparent_1px)] bg-[length:3px_3px] pointer-events-none"></div>
                  <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(0,50,0,0.1)_1px,transparent_1px)] bg-[length:3px_3px] pointer-events-none"></div>
                  
                  {/* Efeito de scan line */}
                  <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(0,0,0,0.07)_1px,transparent_1px)] bg-[length:100%_3px] pointer-events-none"></div>
                  
                  {/* Moldura do LCD */}
                  <div className="absolute inset-x-0 top-0 h-6 bg-gradient-to-b from-[#0c3d0c] to-[#126d12] pointer-events-none"></div>
                  <div className="absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-[#0c3d0c] to-[#126d12] pointer-events-none"></div>
                  <div className="absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-[#0c3d0c] to-[#126d12] pointer-events-none"></div>
                  <div className="absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-[#0c3d0c] to-[#126d12] pointer-events-none"></div>
                </>
              )}
              
              {/* Borda do display - SEMPRE VISÍVEL */}
              <div className="border-b-2 border-zinc-800 py-1 px-2 bg-[#0c3d0c] bg-opacity-90 relative z-10 flex-shrink-0">
                <div className="text-xs text-[#6bd865] flex justify-between items-center">
                  <span className="font-bold tracking-widest">LCD_TERMINAL</span>
                  <span className={`h-2 w-2 rounded-full ${systemPowered ? 'bg-green-400 animate-pulse' : 'bg-red-500'}`}></span>
                </div>
              </div>
              
              {/* Conteúdo do display com scroll vertical */}
              <div 
                ref={displayRef}
                className={`flex-1 p-4 px-6 text-xs overflow-y-auto relative z-10 ${
                  systemPowered && controlDisplayBooted ? 'text-[#65ff63] bg-[#126d12]' : 'text-transparent bg-zinc-900'
                } ${displayGlitch ? 'animate-textDistortion' : ''}`}
                style={{ 
                  textShadow: systemPowered && controlDisplayBooted ? '0 0 6px rgba(101, 255, 99, 0.8)' : 'none',
                  fontFamily: 'monospace',
                  letterSpacing: '0.06em',
                  lineHeight: '1.3',
                  fontWeight: '500',
                  scrollbarWidth: 'thin',
                  scrollbarColor: '#166534 #14532d'
                }}
              >
                {/* Efeito de glitch ocasional */}
                {displayGlitch && (
                  <>
                    <div className="absolute inset-0 bg-[#65ff63] bg-opacity-5 z-20"></div>
                    <div className="absolute left-0 top-[33%] h-[2px] w-full bg-[#65ff63] bg-opacity-10 z-20 animate-glitchLine"></div>
                    <div className="absolute left-[25%] top-0 h-full w-[2px] bg-[#65ff63] bg-opacity-10 z-20 animate-glitchVertical"></div>
                  </>
                )}
                
                {/* Conteúdo do texto - Versão com efeito de digitação */}
                {displayLog.map((line, index) => (
                  <div 
                    key={`line-${index}-${line}`} 
                    className="mb-2 flex items-start"
                  >
                    {/* Prefixo de terminal > */}
                    <span className="text-[#8eff8c] mr-2 inline-block animate-pulse">
                      {'>'}
                    </span>
                    
                    {/* Conteúdo do texto com efeito de cursor piscante no final */}
                    <div className={`typewriter-text relative inline-block ${textGlitchEffect ? 'animate-glitch' : ''}`}>
                      {line}
                      <span className="inline-block h-[10px] w-[6px] bg-[#65ff63] ml-1 animate-pulse opacity-80"></span>
                    </div>
                  </div>
                ))}
              </div>
              
              {/* Efeito de reflexo */}
              {systemPowered && controlDisplayBooted && (
                <>
                  <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-white opacity-5 pointer-events-none"></div>
                  <div className="absolute inset-x-0 top-0 h-8 bg-white opacity-5 transform origin-top scale-y-75 pointer-events-none"></div>
                </>
              )}
            </div>
            
            {/* Dois botões lado a lado: Power (verde) e Iniciar/Fogo (vermelho) */}
            <div className="flex justify-center gap-6 w-full mt-auto">
              {/* Botão de ligar/desligar (verde) */}
              <motion.button
                className={`relative w-20 h-20 rounded-full flex items-center justify-center focus:outline-none z-30
                  ${systemPowered ? 'bg-green-600' : 'bg-green-900'} 
                  ${isButtonPressed ? 'scale-95' : 'scale-100'}`}
                onClick={toggleSystemPower}
                whileTap={{ scale: 0.95 }}
                animate={{ 
                  boxShadow: systemPowered 
                    ? ['0 0 15px 5px rgba(0,255,0,0.7)', '0 0 20px 10px rgba(0,255,0,0.5)', '0 0 15px 5px rgba(0,255,0,0.7)'] 
                    : '0 0 5px 2px rgba(0,255,0,0.3)'
                }}
                transition={{ 
                  duration: 2,
                  repeat: systemPowered ? Infinity : 0,
                  repeatType: "reverse"
                }}
              >
                {/* Base metálica do botão */}
                <div className="absolute inset-0 rounded-full bg-gradient-to-b from-zinc-400 to-zinc-700 -z-10"></div>
                
                {/* Botão verde */}
                <div className={`absolute inset-2 rounded-full ${systemPowered ? 'bg-green-500' : 'bg-green-800'} 
                  ${systemPowered ? 'shadow-[inset_0_0_20px_rgba(255,255,255,0.5)]' : 'shadow-[inset_0_0_10px_rgba(0,0,0,0.5)]'}`}>
                  
                  {/* Reflexo no botão */}
                  <div className="absolute top-1/4 left-1/4 w-1/4 h-1/4 bg-white opacity-20 rounded-full"></div>
                </div>
                
                {/* Ícone clássico de power */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <svg className={`w-8 h-8 ${systemPowered ? 'text-white' : 'text-zinc-300'} opacity-70`} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3v10M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z"></path>
                  </svg>
                </div>
                
                {/* Brilho externo */}
                <div className={`absolute inset-[-5px] rounded-full ${systemPowered ? 'bg-green-500 opacity-30 animate-pulse' : 'bg-transparent'}`}></div>
              </motion.button>
              
              {/* Botão de iniciar processo (vermelho com fogo minimalista) */}
              <motion.button
                className={`relative w-20 h-20 rounded-full flex items-center justify-center focus:outline-none z-30
                  ${systemPowered && isConnected && selectedBurnToken ? 'bg-red-600 cursor-pointer' : 'bg-red-900 cursor-not-allowed opacity-70'}`}
                onClick={startProcess}
                whileTap={systemPowered && isConnected && selectedBurnToken ? { scale: 0.95 } : {}}
                animate={{ 
                  boxShadow: processStatus === "burning"
                    ? ['0 0 15px 5px rgba(255,0,0,0.7)', '0 0 20px 10px rgba(255,0,0,0.5)', '0 0 15px 5px rgba(255,0,0,0.7)'] 
                    : '0 0 5px 2px rgba(255,0,0,0.3)'
                }}
                transition={{ 
                  duration: 2,
                  repeat: processStatus === "burning" ? Infinity : 0,
                  repeatType: "reverse"
                }}
                disabled={!systemPowered || !isConnected || !selectedBurnToken}
              >
                {/* Base metálica do botão */}
                <div className="absolute inset-0 rounded-full bg-gradient-to-b from-zinc-400 to-zinc-700 -z-10"></div>
                
                {/* Botão vermelho */}
                <div className={`absolute inset-2 rounded-full ${
                  systemPowered && isConnected && selectedBurnToken ? 'bg-red-500' : 'bg-red-800'
                } ${
                  systemPowered && isConnected && selectedBurnToken ? 'shadow-[inset_0_0_20px_rgba(255,255,255,0.5)]' : 'shadow-[inset_0_0_10px_rgba(0,0,0,0.5)]'
                }`}>
                  
                  {/* Reflexo no botão */}
                  <div className="absolute top-1/4 left-1/4 w-1/4 h-1/4 bg-white opacity-20 rounded-full"></div>
                </div>
                
                {/* Ícone de fogo minimalista */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <svg className={`w-7 h-7 ${
                    systemPowered && isConnected && selectedBurnToken ? 'text-white' : 'text-zinc-300'
                  } opacity-70`} 
                  viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 12c2-2.96 0-7-1-8 0 0 0 3-1 4l-2 2c-1 1-1.5 5.64 0 6c1.5 .36 2 0 3-1s1-1 1-1"></path>
                    <path d="M14 12c0 1-1 2-2 2s-2-1-2-2 1-2 2-2 2 1 2 2z"></path>
                  </svg>
                </div>
                
                {/* Brilho externo */}
                <div className={`absolute inset-[-5px] rounded-full ${
                  processStatus === "burning" ? 'bg-red-500 opacity-30 animate-pulse' : 'bg-transparent'
                }`}></div>
              </motion.button>
            </div>
            
            {/* Legenda dos botões (agora diretamente alinhados com os botões) */}
            <div className="flex justify-center w-full mt-2 text-xs text-zinc-400">
              <div className="flex flex-col items-center w-20">
                <span className={`mt-1 ${textGlitchEffect ? 'animate-glitch' : ''}`}>ON/OFF</span>
              </div>
              <div className="flex flex-col items-center w-20 ml-6">
                <span className={`mt-1 ${textGlitchEffect ? 'animate-glitch' : ''}`}>QUEIMAR</span>
              </div>
            </div>
          </div>
          
          {/* Painel central: BURN NFT */}
          <div className="w-1/3 bg-zinc-800 rounded-lg border-2 border-zinc-600 p-6 relative transform skew-x-2 shadow-xl h-[450px] flex flex-col">
            <div className="absolute top-3 left-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500"></div>
            <div className="absolute top-3 right-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500"></div>
            <div className="absolute bottom-3 left-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500"></div>
            <div className="absolute bottom-3 right-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500"></div>
            
            {/* Display digital estilo LCD verde para o NFT de burn */}
            <div className={`w-full border-4 border-zinc-800 rounded-lg p-0 font-mono flex-grow flex flex-col relative overflow-hidden shadow-lg ${
              systemPowered ? '' : 'bg-zinc-900'
            } ${displayGlitch || textGlitchEffect ? 'animate-glitch' : ''}`}>
              {/* Estrutura do LCD */}
              {systemPowered && (
                <>
                  <div className="absolute inset-0 bg-[#126d12] pointer-events-none"></div>
                  
                  {/* Efeito de textura de LCD */}
                  <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,50,0,0.1)_1px,transparent_1px)] bg-[length:3px_3px] pointer-events-none"></div>
                  <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(0,50,0,0.1)_1px,transparent_1px)] bg-[length:3px_3px] pointer-events-none"></div>
                  
                  {/* Efeito de scan line */}
                  <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(0,0,0,0.07)_1px,transparent_1px)] bg-[length:100%_3px] pointer-events-none"></div>
                  
                  {/* Moldura do LCD */}
                  <div className="absolute inset-x-0 top-0 h-6 bg-gradient-to-b from-[#0c3d0c] to-[#126d12] pointer-events-none"></div>
                  <div className="absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-[#0c3d0c] to-[#126d12] pointer-events-none"></div>
                  <div className="absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-[#0c3d0c] to-[#126d12] pointer-events-none"></div>
                  <div className="absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-[#0c3d0c] to-[#126d12] pointer-events-none"></div>
                </>
              )}
              
              {/* Borda do display */}
              <div className="border-b-2 border-zinc-800 py-1 px-2 bg-[#0c3d0c] bg-opacity-90 relative z-10 flex-shrink-0">
                <div className="text-xs text-[#6bd865] flex justify-between items-center">
                  <span className={`font-bold tracking-widest ${textGlitchEffect ? 'animate-glitch' : ''}`}>BURN_SELECTION</span>
                  <span className={`h-2 w-2 rounded-full ${systemPowered ? 'bg-green-400 animate-pulse' : 'bg-red-500'}`}></span>
                </div>
              </div>
              
              {/* Menu de seleção - só visível após inicialização */}
              {systemPowered && burnDisplayBooted && isConnected && (
                <div className="px-3 py-2 border-b border-zinc-800 bg-[#0a330a] z-10 flex-shrink-0">
                  <select 
                    className={`w-full bg-[#0a290a] font-mono text-xs rounded border border-[#208020] focus:border-[#65ff63] focus:outline-none appearance-none p-1.5 ${
                      systemPowered && isConnected ? 'text-[#65ff63]' : 'text-[#2a5f2a]'
                    }`}
                    onChange={(e) => {
                      if (systemPowered && isConnected || true) { // Para fins de demonstração
                        // Usar os exemplos de NFTs para demonstração
                        const tokens = burnableTokens.length > 0 ? burnableTokens : exampleNFTs;
                        const selected = tokens.find(token => token.id === e.target.value);
                        setSelectedBurnToken(selected || null);
                        if (selected) {
                          addToDisplay(`SELECIONADO: TOKEN #${selected.id}`);
                        }
                      }
                    }}
                    value={selectedBurnToken?.id || ''}
                    disabled={!systemPowered || !isConnected}
                  >
                    <option value="" className={`bg-black text-[#65ff63] ${textGlitchEffect ? 'animate-glitch' : ''}`}>SELECIONE UM TOKEN PARA QUEIMAR</option>
                    {(burnableTokens.length > 0 ? burnableTokens : exampleNFTs).map(token => (
                      <option key={token.id} value={token.id} className={`bg-black text-[#65ff63] ${textGlitchEffect ? 'animate-glitch' : ''}`}>
                        TOKEN #{token.id}: {token.name}
                      </option>
                    ))}
                  </select>
                  <div className="absolute inset-y-0 right-3 top-8 flex items-center px-2 pointer-events-none">
                    <svg className={`w-4 h-4 ${systemPowered ? 'text-[#65ff63]' : 'text-[#2a5f2a]'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path>
                    </svg>
                  </div>
                </div>
              )}

              {/* Conteúdo do display com visualização do NFT ou mensagem de boot */}
              <div className="flex-grow flex items-center justify-center p-6 relative z-10 bg-[#126d12]">
                {!systemPowered ? (
                  <div className="text-transparent">DESLIGADO</div>
                ) : !burnDisplayBooted ? (
                  <div className="text-[#65ff63] text-center p-4 font-mono text-xs flex flex-col items-center justify-center animate-fadeIn">
                    <div className={`mb-4 ${textGlitchEffect ? 'animate-glitch' : ''}`}>INICIALIZANDO MÓDULO BURN...</div>
                    <div className="w-16 h-16 border-4 border-[#65ff63] border-t-transparent rounded-full animate-spin"></div>
                  </div>
                ) : !isConnected ? (
                  <div className="text-[#65ff63] text-center p-4 font-mono text-xs">
                    <span className={`${textGlitchEffect ? 'animate-glitch' : ''}`}>AGUARDANDO CONEXÃO DE WALLET</span>
                    <div className="mt-4 w-12 h-12 border-4 border-[#65ff63] border-t-transparent rounded-full animate-spin mx-auto"></div>
                  </div>
                ) : selectedBurnToken ? (
                  <div className="w-full h-full max-w-[200px] max-h-[200px] mx-auto relative">
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="relative w-full h-full">
                        <Image 
                          src={selectedBurnToken.image}
                          alt={`NFT #${selectedBurnToken.id}`}
                          fill
                          className="rounded object-contain mix-blend-screen"
                        />
                        {/* Overlay verde para efeito de terminal */}
                        <div className="absolute inset-0 bg-[#65ff63] opacity-30 mix-blend-color"></div>
                        <div className="absolute inset-0 bg-[linear-gradient(rgba(0,20,0,0.1)_1px,transparent_1px)] bg-[length:2px_2px]"></div>
                      </div>
                    </div>
                    <div className="absolute bottom-[-20px] left-0 w-full text-center">
                      <p className={`text-[#65ff63] font-mono text-xs ${textGlitchEffect ? 'animate-glitch' : ''}`}>TOKEN #{selectedBurnToken.id}</p>
                    </div>
                  </div>
                ) : (
                  <div className="text-[#65ff63] text-center p-4 font-mono text-xs">
                    <span className={`${textGlitchEffect ? 'animate-glitch' : ''}`}>SELECIONE UM TOKEN NO MENU ACIMA</span>
                  </div>
                )}
              </div>
              
              {/* Efeito de reflexo */}
              {systemPowered && burnDisplayBooted && (
                <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-white opacity-5 pointer-events-none"></div>
              )}
            </div>
            
            {/* Porta de conexão para o cabo */}
            <div className="absolute left-[-8px] top-1/2 transform -translate-y-1/2 w-6 h-10 bg-zinc-700 border-2 border-zinc-600 rounded-l flex items-center justify-center">
              <div className="w-4 h-4 bg-yellow-500 rounded-full animate-pulse opacity-60"></div>
            </div>
          </div>
          
          {/* Painel direito: REDEEM TOKEN */}
          <div className="w-1/3 bg-zinc-800 rounded-lg border-2 border-zinc-600 p-6 relative transform -skew-x-0 shadow-xl h-[450px] flex flex-col">
            <div className="absolute top-3 left-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500"></div>
            <div className="absolute top-3 right-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500"></div>
            <div className="absolute bottom-3 left-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500"></div>
            <div className="absolute bottom-3 right-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500"></div>
            
            {/* Display digital estilo LCD verde para o NFT de redeem */}
            <div className={`w-full border-4 border-zinc-800 rounded-lg p-0 font-mono flex-grow flex flex-col relative overflow-hidden shadow-lg ${
              systemPowered ? '' : 'bg-zinc-900'
            } ${displayGlitch || textGlitchEffect ? 'animate-glitch' : ''}`}>
              {/* Estrutura do LCD */}
              {systemPowered && (
                <>
                  <div className="absolute inset-0 bg-[#126d12] pointer-events-none"></div>
                  
                  {/* Efeito de textura de LCD */}
                  <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,50,0,0.1)_1px,transparent_1px)] bg-[length:3px_3px] pointer-events-none"></div>
                  <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(0,50,0,0.1)_1px,transparent_1px)] bg-[length:3px_3px] pointer-events-none"></div>
                  
                  {/* Efeito de scan line */}
                  <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(0,0,0,0.07)_1px,transparent_1px)] bg-[length:100%_3px] pointer-events-none"></div>
                  
                  {/* Moldura do LCD */}
                  <div className="absolute inset-x-0 top-0 h-6 bg-gradient-to-b from-[#0c3d0c] to-[#126d12] pointer-events-none"></div>
                  <div className="absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-[#0c3d0c] to-[#126d12] pointer-events-none"></div>
                  <div className="absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-[#0c3d0c] to-[#126d12] pointer-events-none"></div>
                  <div className="absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-[#0c3d0c] to-[#126d12] pointer-events-none"></div>
                </>
              )}
              
              {/* Borda do display */}
              <div className="border-b-2 border-zinc-800 py-1 px-2 bg-[#0c3d0c] bg-opacity-90 relative z-10 flex-shrink-0">
                <div className="text-xs text-[#6bd865] flex justify-between items-center">
                  <span className={`font-bold tracking-widest ${textGlitchEffect ? 'animate-glitch' : ''}`}>REDEEM_TOKEN</span>
                  <span className={`h-2 w-2 rounded-full ${systemPowered ? 'bg-green-400 animate-pulse' : 'bg-red-500'}`}></span>
                </div>
              </div>

              {/* Status do display - só visível após inicialização */}
              {systemPowered && redeemDisplayBooted && (
                <div className="px-3 py-2 border-b border-zinc-800 bg-[#0a330a] z-10 flex-shrink-0">
                  <p className={`font-mono text-xs ${systemPowered ? 'text-[#65ff63]' : 'text-[#2a5f2a]'} ${textGlitchEffect ? 'animate-glitch' : ''}`}>
                    {isConnected ? 'STATUS: PRONTO PARA RECEBER' : 'STATUS: AGUARDANDO CONEXÃO'}
                  </p>
                </div>
              )}

              {/* Conteúdo do display de redeem */}
              <div className="flex-grow flex flex-col items-center justify-center p-6 relative z-10 bg-[#126d12]">
                {!systemPowered ? (
                  <div className="text-transparent">DESLIGADO</div>
                ) : !redeemDisplayBooted ? (
                  <div className="text-[#65ff63] text-center p-4 font-mono text-xs flex flex-col items-center justify-center animate-fadeIn">
                    <div className={`mb-4 ${textGlitchEffect ? 'animate-glitch' : ''}`}>INICIALIZANDO MÓDULO REDEEM...</div>
                    <div className="w-16 h-16 border-4 border-[#65ff63] border-t-transparent rounded-full animate-spin"></div>
                  </div>
                ) : !isConnected ? (
                  <div className="text-[#65ff63] text-center font-mono text-xs">
                    AGUARDANDO CONEXÃO DE WALLET
                    <div className="mt-4 w-12 h-12 border-4 border-[#65ff63] border-t-transparent rounded-full animate-spin mx-auto"></div>
                  </div>
                ) : systemPowered && isConnected && redeemableTokens.length > 0 ? (
                  <div className="w-full h-full flex flex-col items-center justify-center animate-fadeIn">
                    <p className="text-[#65ff63] text-xs mb-4 font-mono">TOKEN DISPONÍVEL PARA RESGATE:</p>
                    
                    <div className="relative w-full h-3/4 max-w-[200px] max-h-[200px] mx-auto">
                      <Image 
                        src={redeemableTokens[0].image}
                        alt={`NFT #${redeemableTokens[0].id}`}
                        fill
                        className="rounded object-contain mix-blend-screen"
                      />
                      {/* Overlay verde para efeito de terminal */}
                      <div className="absolute inset-0 bg-[#65ff63] opacity-30 mix-blend-color"></div>
                      <div className="absolute inset-0 bg-[linear-gradient(rgba(0,20,0,0.1)_1px,transparent_1px)] bg-[length:2px_2px]"></div>
                    </div>
                    
                    <p className="text-[#65ff63] font-mono text-xs mt-4">NFT #{redeemableTokens[0].id}</p>
                    <p className="text-[#65ff63] font-mono text-xs mt-1 opacity-70">
                      Será transferido após burn
                    </p>
                  </div>
                ) : (
                  <div className="text-[#65ff63] text-center font-mono text-xs animate-fadeIn">
                    NENHUM TOKEN DISPONÍVEL PARA RESGATE
                    <p className="mt-2 opacity-70">
                      Queime um token para receber uma recompensa.
                    </p>
                  </div>
                )}
              </div>
              
              {/* Efeito de reflexo */}
              {systemPowered && redeemDisplayBooted && (
                <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-white opacity-5 pointer-events-none"></div>
              )}
            </div>
            
            {/* Porta de conexão para o cabo */}
            <div className="absolute left-[-8px] top-1/2 transform -translate-y-1/2 w-6 h-10 bg-zinc-700 border-2 border-zinc-600 rounded-l flex items-center justify-center">
              <div className="w-4 h-4 bg-yellow-500 rounded-full animate-pulse opacity-60"></div>
            </div>
          </div>
        </div>
        
        {/* Cabos de energia conectando os painéis */}
        <svg className="absolute top-0 left-0 w-full h-full pointer-events-none z-10" xmlns="http://www.w3.org/2000/svg">
          {/* Cabo entre o painel de controle e o painel burn */}
          <path 
            d="M 32% 50% C 35% 50%, 37.5% 50%, 41% 50%" 
            fill="none" 
            stroke="#fbbf24" 
            strokeWidth="8" 
            strokeLinecap="round"
            filter="drop-shadow(0 0 5px rgba(251, 191, 36, 0.5))"
          />
          
          {/* Cabo entre o painel burn e o painel redeem */}
          <path 
            d="M 62% 50% C 64% 50%, 66% 50%, 68% 50%" 
            fill="none" 
            stroke="#fbbf24" 
            strokeWidth="8" 
            strokeLinecap="round"
            filter="drop-shadow(0 0 5px rgba(251, 191, 36, 0.5))"
          />
        </svg>
      </div>
    </div>
  )
} 