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

  @keyframes blinkDistortion {
    0%, 100% { opacity: 0; }
    5%, 10% { opacity: 0.4; left: -10px; }
    15%, 20% { opacity: 0.3; left: 10px; }
    25% { opacity: 0; }
    30%, 70% { opacity: 0; }
    75%, 80% { opacity: 0.5; top: 5px; }
    85%, 90% { opacity: 0.3; top: -5px; }
    95% { opacity: 0; }
  }

  @keyframes scanlineAnimation {
    0% { transform: translateY(-100%); }
    100% { transform: translateY(100%); }
  }

  @keyframes rgbSplit {
    0%, 100% {
      text-shadow: -1px 0 0 rgba(255,0,0,0.7), 0 0 0 rgba(0,255,0,0.7), 1px 0 0 rgba(0,0,255,0.7);
    }
    25% {
      text-shadow: -3px 0 0 rgba(255,0,0,0.7), 0 0 0 rgba(0,255,0,0.7), 3px 0 0 rgba(0,0,255,0.7);
    }
    50% {
      text-shadow: -1px 0 0 rgba(255,0,0,0.7), 0 0 0 rgba(0,255,0,0.7), 1px 0 0 rgba(0,0,255,0.7);
    }
    75% {
      text-shadow: -2px 0 0 rgba(255,0,0,0.7), 0 0 0 rgba(0,255,0,0.7), 2px 0 0 rgba(0,0,255,0.7);
    }
  }

  @keyframes distortionWave {
    0% { transform: skew(0deg, 0deg); }
    25% { transform: skew(3deg, 0deg); }
    50% { transform: skew(0deg, 0deg); }
    75% { transform: skew(-3deg, 0deg); }
    100% { transform: skew(0deg, 0deg); }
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

  .animate-rgb-split {
    animation: rgbSplit 0.5s ease-in-out infinite;
  }

  .animate-distortion-wave {
    animation: distortionWave 1.5s ease-in-out infinite;
  }

  .glitch-effect-container {
    position: relative;
  }

  .glitch-effect-container::before,
  .glitch-effect-container::after {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    z-index: 10;
    pointer-events: none;
  }

  .glitch-effect-container::before {
    background: rgba(255, 0, 0, 0.1);
    animation: blinkDistortion 3s linear infinite;
  }

  .glitch-effect-container::after {
    background: linear-gradient(transparent 20%, rgba(101, 255, 99, 0.15) 21%, transparent 22%);
    height: 20%;
    animation: scanlineAnimation 3s linear infinite;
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
  
  // Estados para controlar efeitos de glitch intensos
  const [severeGlitchMode, setSevereGlitchMode] = useState(false);
  const [displayFlicker, setDisplayFlicker] = useState(false);
  const [displayShake, setDisplayShake] = useState(false);
  const [displayOffset, setDisplayOffset] = useState(false);
  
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
    
    // Ativar efeitos de glitch intensos
    setSevereGlitchMode(true);
    setDisplayFlicker(true);
    setDisplayShake(true);
    setDisplayOffset(true);
    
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
                      
                      // Simulação de glitch ainda mais intenso no momento crítico
                      setDisplayGlitch(true);
                      
                      // Simular tempo de confirmação da blockchain
                      setTimeout(() => {
                        addToDisplay("TRANSAÇÃO CONFIRMADA!");
                        setDisplayGlitch(false);
                        
                        setTimeout(() => {
                          addToDisplay("QUEIMA CONCLUÍDA!");
                          
                          // Começar a reduzir os efeitos de glitch
                          setDisplayShake(false);
                          
                          setTimeout(() => {
                            addToDisplay("RECEBENDO RECOMPENSA...");
                            setDisplayOffset(false);
                            
                            setTimeout(() => {
                              addToDisplay("PROCESSO FINALIZADO");
                              
                              setTimeout(() => {
                                addToDisplay("AGUARDANDO COMANDO");
                                // Desativar todos os efeitos de glitch
                                setSevereGlitchMode(false);
                                setDisplayFlicker(false);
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
                      // Desativar todos os efeitos de glitch
                      setSevereGlitchMode(false);
                      setDisplayFlicker(false);
                      setDisplayShake(false);
                      setDisplayOffset(false);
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
          // Desativar todos os efeitos de glitch
          setSevereGlitchMode(false);
          setDisplayFlicker(false);
          setDisplayShake(false);
          setDisplayOffset(false);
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
              systemPowered ? 'shadow-[0_0_15px_5px_rgba(0,255,0,0.2)]' : ''
            }`}>
              {/* Estrutura do LCD - fundo verde escuro mesmo quando desligado */}
              <div className="absolute inset-0 bg-[#0a290a] pointer-events-none"></div>
              
              {systemPowered && (
                <>
                  <div className="absolute inset-0 bg-[#126d12] pointer-events-none"></div>
                  
                  {/* Efeito de textura de LCD */}
                  <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,50,0,0.1)_1px,transparent_1px)] bg-[length:3px_3px] pointer-events-none"></div>
                  <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(0,50,0,0.1)_1px,transparent_1px)] bg-[length:3px_3px] pointer-events-none"></div>
                  
                  {/* Efeito de scan line */}
                  <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(0,0,0,0.07)_1px,transparent_1px)] bg-[length:100%_3px] pointer-events-none"></div>
                  
                  {/* Efeito de glitch para modo severo */}
                  {severeGlitchMode && (
                    <>
                      <div className="absolute inset-0 bg-[#65ff63] opacity-5 mix-blend-screen"></div>
                      <div className="absolute h-[1px] w-full bg-white opacity-40 top-[33%] left-0 animate-pulse"></div>
                      <div className="absolute h-[1px] w-full bg-white opacity-30 top-[78%] left-0 animate-pulse" style={{ animationDelay: '0.3s' }}></div>
                    </>
                  )}
                  
                  {/* Efeito de flicker para modo severo */}
                  {displayFlicker && (
                    <div className="absolute inset-0 bg-[#65ff63] opacity-10 mix-blend-screen animate-pulse"></div>
                  )}
                  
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
                  <span className={`font-bold tracking-widest ${!systemPowered ? 'opacity-0' : ''} ${severeGlitchMode ? 'animate-glitch-severe' : ''}`}>LCD_TERMINAL</span>
                  <span className={`h-2 w-2 rounded-full ${systemPowered ? 'bg-green-400 animate-pulse' : 'bg-red-500'} ${severeGlitchMode ? 'animate-pulse' : ''}`}></span>
                </div>
              </div>
              
              {/* Conteúdo do display com scroll vertical */}
              <div 
                ref={displayRef}
                className={`flex-1 p-4 px-6 text-xs overflow-y-auto relative z-10 ${
                  systemPowered && controlDisplayBooted ? 'text-[#65ff63] bg-[#126d12]' : 'text-[#0a290a] bg-[#0a290a]'
                } ${displayGlitch ? 'animate-textDistortion' : ''} ${severeGlitchMode ? 'animate-screen-glitch glitch-effect-container' : ''}`}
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
                <div className={`${displayShake ? 'animate-shake' : ''} ${displayOffset ? 'animate-offset' : ''} ${severeGlitchMode ? 'animate-distortion-wave' : ''}`}>
                  {displayLog.map((line, index) => (
                    <div 
                      key={`line-${index}-${line}`} 
                      className="mb-2 flex items-start"
                    >
                      {/* Prefixo de terminal > */}
                      <span className={`text-[#8eff8c] mr-2 inline-block animate-pulse ${severeGlitchMode ? 'animate-glitch-severe' : ''}`}>
                        {'>'}
                      </span>
                      
                      {/* Conteúdo do texto com efeito de cursor piscante no final */}
                      <div className={`relative inline-block ${textGlitchEffect || severeGlitchMode ? 'animate-glitch' : ''} ${severeGlitchMode ? 'animate-rgb-split' : ''}`}>
                        {line}
                        <span className={`inline-block h-[10px] w-[6px] bg-[#65ff63] ml-1 animate-pulse opacity-80 ${severeGlitchMode ? 'animate-glitch-severe' : ''}`}></span>
                      </div>
                    </div>
                  ))}
                </div>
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
              <div className="relative w-20 h-20 rounded-full flex items-center justify-center">
                {/* Base metálica do botão - agora fora do motion */}
                <div className="absolute inset-0 rounded-full bg-gradient-to-b from-zinc-400 to-zinc-700 z-10"></div>
                
                <motion.button
                  className={`absolute inset-2 rounded-full flex items-center justify-center focus:outline-none z-20
                    ${systemPowered ? 'bg-green-500' : 'bg-green-800'} 
                    ${isButtonPressed ? 'scale-95' : 'scale-100'}`}
                  onClick={toggleSystemPower}
                  whileTap={{ scale: 0.92 }}
                  transition={{ 
                    type: "spring", 
                    stiffness: 500, 
                    damping: 15
                  }}
                  animate={{ 
                    boxShadow: systemPowered 
                      ? ['0 0 15px 5px rgba(0,255,0,0.7)', '0 0 20px 10px rgba(0,255,0,0.5)', '0 0 15px 5px rgba(0,255,0,0.7)'] 
                      : '0 0 5px 2px rgba(0,255,0,0.3)',
                    transition: {
                      duration: 2,
                      repeat: systemPowered ? Infinity : 0,
                      repeatType: "reverse"
                    }
                  }}
                >
                  {/* Reflexo no botão */}
                  <div className="absolute top-1/4 left-1/4 w-1/4 h-1/4 bg-white opacity-20 rounded-full"></div>
                  
                  {/* Ícone clássico de power */}
                  <svg className={`w-8 h-8 ${systemPowered ? 'text-white' : 'text-zinc-300'} opacity-70`} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3v10M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z"></path>
                  </svg>
                  
                  {/* Brilho externo */}
                  <div className={`absolute inset-[-5px] rounded-full ${systemPowered ? 'bg-green-500 opacity-30 animate-pulse' : 'bg-transparent'}`}></div>
                </motion.button>
              </div>
              
              {/* Botão de iniciar processo (vermelho com fogo minimalista) */}
              <div className="relative w-20 h-20 rounded-full flex items-center justify-center">
                {/* Base metálica do botão - agora fora do motion */}
                <div className="absolute inset-0 rounded-full bg-gradient-to-b from-zinc-400 to-zinc-700 z-10"></div>
                
                <motion.button
                  className={`absolute inset-2 rounded-full flex items-center justify-center focus:outline-none z-20
                    ${systemPowered && isConnected && selectedBurnToken ? 'bg-red-500' : 'bg-red-800'} 
                    ${processStatus === "burning" ? 'scale-98' : 'scale-100'}`}
                  onClick={startProcess}
                  whileTap={systemPowered && isConnected && selectedBurnToken ? { scale: 0.92 } : {}}
                  transition={{ 
                    type: "spring", 
                    stiffness: 500, 
                    damping: 15
                  }}
                  animate={{ 
                    boxShadow: processStatus === "burning"
                      ? ['0 0 15px 5px rgba(255,0,0,0.7)', '0 0 20px 10px rgba(255,0,0,0.5)', '0 0 15px 5px rgba(255,0,0,0.7)'] 
                      : '0 0 5px 2px rgba(255,0,0,0.3)',
                    transition: {
                      duration: 2,
                      repeat: processStatus === "burning" ? Infinity : 0,
                      repeatType: "reverse"
                    }
                  }}
                  disabled={!systemPowered || !isConnected || !selectedBurnToken}
                >
                  {/* Reflexo no botão */}
                  <div className="absolute top-1/4 left-1/4 w-1/4 h-1/4 bg-white opacity-20 rounded-full"></div>
                  
                  {/* Ícone de fogo mais detalhado */}
                  <svg 
                    className={`w-10 h-10 ${processStatus === "burning" ? 'animate-pulse' : ''}`}
                    viewBox="0 0 612 612" 
                    fill="none" 
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <defs>
                      <linearGradient id="flameGradient" x1="0%" y1="100%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor={systemPowered && isConnected && selectedBurnToken ? "#FF4500" : "#666666"} />
                        <stop offset="100%" stopColor={systemPowered && isConnected && selectedBurnToken ? "#FFA500" : "#999999"} />
                      </linearGradient>
                    </defs>
                    <path 
                      d="M216.02,611.195c5.978,3.178,12.284-3.704,8.624-9.4c-19.866-30.919-38.678-82.947-8.706-149.952
                        c49.982-111.737,80.396-169.609,80.396-169.609s16.177,67.536,60.029,127.585c42.205,57.793,65.306,130.478,28.064,191.029
                        c-3.495,5.683,2.668,12.388,8.607,9.349c46.1-23.582,97.806-70.885,103.64-165.017c2.151-28.764-1.075-69.034-17.206-119.851
                        c-20.741-64.406-46.239-94.459-60.992-107.365c-4.413-3.861-11.276-0.439-10.914,5.413c4.299,69.494-21.845,87.129-36.726,47.386
                        c-5.943-15.874-9.409-43.33-9.409-76.766c0-55.665-16.15-112.967-51.755-159.531c-9.259-12.109-20.093-23.424-32.523-33.073
                        c-4.5-3.494-11.023,0.018-10.611,5.7c2.734,37.736,0.257,145.885-94.624,275.089c-86.029,119.851-52.693,211.896-40.864,236.826
                        C153.666,566.767,185.212,594.814,216.02,611.195z"
                      fill="url(#flameGradient)"
                      className={`${processStatus === "burning" ? 'drop-shadow-[0_0_8px_#FFA500]' : ''}`}
                      transform="scale(0.8) translate(60, 0)"
                    />
                  </svg>

                  {/* Pequenas partículas de fogo quando o botão está ativo */}
                  {processStatus === "burning" && (
                    <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
                      <div className="animate-flame-particle absolute w-2 h-2 rounded-full bg-orange-300 opacity-80"
                        style={{ top: '40%', left: '48%', animation: 'floatParticle 1.2s ease-out infinite' }}></div>
                      <div className="animate-flame-particle absolute w-1.5 h-1.5 rounded-full bg-orange-400 opacity-80"
                        style={{ top: '45%', left: '52%', animation: 'floatParticle 0.9s ease-out infinite 0.3s' }}></div>
                      <div className="animate-flame-particle absolute w-1 h-1 rounded-full bg-yellow-300 opacity-70"
                        style={{ top: '55%', left: '45%', animation: 'floatParticle 1.5s ease-out infinite 0.7s' }}></div>
                    </div>
                  )}
                  
                  {/* Brilho externo */}
                  <div className={`absolute inset-[-5px] rounded-full ${
                    processStatus === "burning" ? 'bg-red-500 opacity-30 animate-pulse' : 'bg-transparent'
                  }`}></div>
                </motion.button>
              </div>
            </div>
            
            {/* Legenda dos botões (agora diretamente alinhados com os botões) */}
            <div className="flex justify-center w-full mt-2 text-xs text-zinc-400">
              <div className="flex flex-col items-center w-20">
                <span className="mt-1">ON/OFF</span>
              </div>
              <div className="flex flex-col items-center w-20 ml-6">
                <span className="mt-1">QUEIMAR</span>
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
              systemPowered ? 'shadow-[0_0_15px_5px_rgba(0,255,0,0.2)]' : ''
            }`}>
              {/* Estrutura do LCD - fundo verde escuro mesmo quando desligado */}
              <div className="absolute inset-0 bg-[#0a290a] pointer-events-none"></div>
              
              {systemPowered && (
                <>
                  <div className="absolute inset-0 bg-[#126d12] pointer-events-none"></div>
                  
                  {/* Efeito de textura de LCD */}
                  <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,50,0,0.1)_1px,transparent_1px)] bg-[length:3px_3px] pointer-events-none"></div>
                  <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(0,50,0,0.1)_1px,transparent_1px)] bg-[length:3px_3px] pointer-events-none"></div>
                  
                  {/* Efeito de scan line */}
                  <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(0,0,0,0.07)_1px,transparent_1px)] bg-[length:100%_3px] pointer-events-none"></div>
                  
                  {/* Efeito de glitch para modo severo */}
                  {severeGlitchMode && (
                    <>
                      <div className="absolute inset-0 bg-[#65ff63] opacity-5 mix-blend-screen"></div>
                      <div className="absolute h-[1px] w-full bg-white opacity-40 top-[45%] left-0 animate-pulse"></div>
                      <div className="absolute h-[1px] w-full bg-white opacity-30 top-[63%] left-0 animate-pulse" style={{ animationDelay: '0.5s' }}></div>
                    </>
                  )}
                  
                  {/* Efeito de flicker para modo severo */}
                  {displayFlicker && (
                    <div className="absolute inset-0 bg-[#65ff63] opacity-10 mix-blend-screen animate-pulse"></div>
                  )}
                  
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
                  <span className={`font-bold tracking-widest ${!systemPowered ? 'opacity-0' : ''} ${severeGlitchMode ? 'animate-glitch-severe' : textGlitchEffect ? 'animate-glitch' : ''}`}>BURN_SELECTION</span>
                  <span className={`h-2 w-2 rounded-full ${systemPowered ? 'bg-green-400 animate-pulse' : 'bg-red-500'} ${severeGlitchMode ? 'animate-pulse' : ''}`}></span>
                </div>
              </div>
              
              {/* Menu de seleção - só visível após inicialização */}
              {systemPowered && burnDisplayBooted && isConnected && (
                <div className="px-3 py-2 border-b border-zinc-800 bg-[#0a330a] z-10 flex-shrink-0">
                  <div className={`${severeGlitchMode ? 'animate-screen-glitch glitch-effect-container' : ''} ${displayShake ? 'animate-shake' : ''} ${displayOffset ? 'animate-offset' : ''}`}>
                    <select 
                      className={`w-full bg-[#0a290a] font-mono text-xs rounded border border-[#208020] focus:border-[#65ff63] focus:outline-none appearance-none p-1.5 ${
                        systemPowered && isConnected ? 'text-[#65ff63]' : 'text-[#2a5f2a]'
                      } ${severeGlitchMode ? 'animate-rgb-split' : ''}`}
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
                      <option value="" className={`bg-black text-[#65ff63] ${severeGlitchMode ? 'animate-glitch-severe' : textGlitchEffect ? 'animate-glitch' : ''}`}>SELECIONE UM TOKEN PARA QUEIMAR</option>
                      {(burnableTokens.length > 0 ? burnableTokens : exampleNFTs).map(token => (
                        <option key={token.id} value={token.id} className={`bg-black text-[#65ff63] ${severeGlitchMode ? 'animate-glitch-severe' : textGlitchEffect ? 'animate-glitch' : ''}`}>
                          TOKEN #{token.id}: {token.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="absolute inset-y-0 right-3 top-8 flex items-center px-2 pointer-events-none">
                    <svg className={`w-4 h-4 ${systemPowered ? 'text-[#65ff63]' : 'text-[#2a5f2a]'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path>
                    </svg>
                  </div>
                </div>
              )}

              {/* Conteúdo do display com visualização do NFT ou mensagem de boot */}
              <div className={`flex-grow flex items-center justify-center p-6 relative z-10 ${systemPowered && burnDisplayBooted ? 'bg-[#126d12]' : 'bg-[#0a290a]'}`}>
                <div className={`${severeGlitchMode ? 'animate-screen-glitch glitch-effect-container' : ''}`}>
                  {!systemPowered ? (
                    <div className="text-[#0a290a]">DESLIGADO</div>
                  ) : !burnDisplayBooted ? (
                    <div className="text-[#65ff63] text-center p-4 font-mono text-xs flex flex-col items-center justify-center animate-fadeIn">
                      <div className={`mb-4 ${severeGlitchMode ? 'animate-glitch-severe animate-rgb-split' : textGlitchEffect ? 'animate-glitch' : ''}`}>INICIALIZANDO MÓDULO BURN...</div>
                      <div className="w-16 h-16 border-4 border-[#65ff63] border-t-transparent rounded-full animate-spin"></div>
                    </div>
                  ) : !isConnected ? (
                    <div className="text-[#65ff63] text-center p-4 font-mono text-xs">
                      <span className={`${severeGlitchMode ? 'animate-glitch-severe animate-rgb-split' : textGlitchEffect ? 'animate-glitch' : ''}`}>AGUARDANDO CONEXÃO DE WALLET</span>
                      <div className="mt-4 w-12 h-12 border-4 border-[#65ff63] border-t-transparent rounded-full animate-spin mx-auto"></div>
                    </div>
                  ) : selectedBurnToken ? (
                    <div className={`w-full h-full max-w-[200px] max-h-[200px] mx-auto relative ${displayShake ? 'animate-shake' : ''} ${displayOffset ? 'animate-offset' : ''} ${severeGlitchMode ? 'animate-distortion-wave' : ''}`}>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className={`relative w-full h-full ${severeGlitchMode ? 'animate-glitch' : ''}`}>
                          <Image 
                            src={selectedBurnToken.image}
                            alt={`NFT #${selectedBurnToken.id}`}
                            fill
                            className={`rounded object-contain mix-blend-screen ${severeGlitchMode ? 'animate-screen-glitch' : ''}`}
                          />
                          {/* Overlay verde para efeito de terminal */}
                          <div className="absolute inset-0 bg-[#65ff63] opacity-30 mix-blend-color"></div>
                          <div className="absolute inset-0 bg-[linear-gradient(rgba(0,20,0,0.1)_1px,transparent_1px)] bg-[length:2px_2px]"></div>
                          
                          {/* Efeitos de glitch adicionais para a imagem */}
                          {severeGlitchMode && (
                            <>
                              <div className="absolute inset-0 bg-[#ff0000] opacity-5 mix-blend-overlay"></div>
                              <div className="absolute inset-0 left-[2px] bg-[#00ff00] opacity-5 mix-blend-overlay"></div>
                              <div className="absolute inset-0 left-[-2px] bg-[#0000ff] opacity-5 mix-blend-overlay"></div>
                              {/* Novas linhas distorcidas */}
                              <div className="absolute inset-0 left-0 top-[25%] h-[3px] w-full bg-[#65ff63] bg-opacity-20 animate-glitchLine"></div>
                              <div className="absolute inset-0 left-0 top-[75%] h-[2px] w-full bg-[#ff2222] bg-opacity-20 animate-glitchLine"></div>
                              <div className="absolute inset-0 top-0 left-[20%] h-full w-[1px] bg-[#ffffff] bg-opacity-30 animate-glitchVertical"></div>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="absolute bottom-[-20px] left-0 w-full text-center">
                        <p className={`text-[#65ff63] font-mono text-xs ${severeGlitchMode ? 'animate-glitch-severe animate-rgb-split' : textGlitchEffect ? 'animate-glitch' : ''}`}>TOKEN #{selectedBurnToken.id}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="text-[#65ff63] text-center p-4 font-mono text-xs">
                      <span className={`${severeGlitchMode ? 'animate-glitch-severe animate-rgb-split' : textGlitchEffect ? 'animate-glitch' : ''}`}>SELECIONE UM TOKEN NO MENU ACIMA</span>
                    </div>
                  )}
                </div>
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
              systemPowered ? 'shadow-[0_0_15px_5px_rgba(0,255,0,0.2)]' : ''
            }`}>
              {/* Estrutura do LCD - fundo verde escuro mesmo quando desligado */}
              <div className="absolute inset-0 bg-[#0a290a] pointer-events-none"></div>
              
              {systemPowered && (
                <>
                  <div className="absolute inset-0 bg-[#126d12] pointer-events-none"></div>
                  
                  {/* Efeito de textura de LCD */}
                  <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,50,0,0.1)_1px,transparent_1px)] bg-[length:3px_3px] pointer-events-none"></div>
                  <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(0,50,0,0.1)_1px,transparent_1px)] bg-[length:3px_3px] pointer-events-none"></div>
                  
                  {/* Efeito de scan line */}
                  <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(0,0,0,0.07)_1px,transparent_1px)] bg-[length:100%_3px] pointer-events-none"></div>
                  
                  {/* Efeito de glitch para modo severo */}
                  {severeGlitchMode && (
                    <>
                      <div className="absolute inset-0 bg-[#65ff63] opacity-5 mix-blend-screen"></div>
                      <div className="absolute h-[1px] w-full bg-white opacity-40 top-[23%] left-0 animate-pulse"></div>
                      <div className="absolute h-[1px] w-full bg-white opacity-30 top-[67%] left-0 animate-pulse" style={{ animationDelay: '0.7s' }}></div>
                    </>
                  )}
                  
                  {/* Efeito de flicker para modo severo */}
                  {displayFlicker && (
                    <div className="absolute inset-0 bg-[#65ff63] opacity-10 mix-blend-screen animate-pulse"></div>
                  )}
                  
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
                  <span className={`font-bold tracking-widest ${!systemPowered ? 'opacity-0' : ''} ${severeGlitchMode ? 'animate-glitch-severe' : textGlitchEffect ? 'animate-glitch' : ''}`}>REDEEM_TOKEN</span>
                  <span className={`h-2 w-2 rounded-full ${systemPowered ? 'bg-green-400 animate-pulse' : 'bg-red-500'} ${severeGlitchMode ? 'animate-pulse' : ''}`}></span>
                </div>
              </div>

              {/* Status do display - só visível após inicialização */}
              {systemPowered && redeemDisplayBooted && (
                <div className="px-3 py-2 border-b border-zinc-800 bg-[#0a330a] z-10 flex-shrink-0">
                  <div className={`${severeGlitchMode ? 'animate-screen-glitch glitch-effect-container' : ''} ${displayShake ? 'animate-shake' : ''} ${displayOffset ? 'animate-offset' : ''}`}>
                    <p className={`font-mono text-xs ${systemPowered ? 'text-[#65ff63]' : 'text-[#2a5f2a]'} ${severeGlitchMode ? 'animate-glitch-severe animate-rgb-split' : textGlitchEffect ? 'animate-glitch' : ''}`}>
                      {isConnected ? 'STATUS: PRONTO PARA RECEBER' : 'STATUS: AGUARDANDO CONEXÃO'}
                    </p>
                  </div>
                </div>
              )}

              {/* Conteúdo do display de redeem */}
              <div className={`flex-grow flex flex-col items-center justify-center p-6 relative z-10 ${systemPowered && redeemDisplayBooted ? 'bg-[#126d12]' : 'bg-[#0a290a]'}`}>
                <div className={`${severeGlitchMode ? 'animate-screen-glitch glitch-effect-container' : ''}`}>
                  {!systemPowered ? (
                    <div className="text-[#0a290a]">DESLIGADO</div>
                  ) : !redeemDisplayBooted ? (
                    <div className="text-[#65ff63] text-center p-4 font-mono text-xs flex flex-col items-center justify-center animate-fadeIn">
                      <div className={`mb-4 ${severeGlitchMode ? 'animate-glitch-severe animate-rgb-split' : textGlitchEffect ? 'animate-glitch' : ''}`}>INICIALIZANDO MÓDULO REDEEM...</div>
                      <div className="w-16 h-16 border-4 border-[#65ff63] border-t-transparent rounded-full animate-spin"></div>
                    </div>
                  ) : !isConnected ? (
                    <div className="text-[#65ff63] text-center font-mono text-xs">
                      <span className={`${severeGlitchMode ? 'animate-glitch-severe animate-rgb-split' : textGlitchEffect ? 'animate-glitch' : ''}`}>AGUARDANDO CONEXÃO DE WALLET</span>
                      <div className="mt-4 w-12 h-12 border-4 border-[#65ff63] border-t-transparent rounded-full animate-spin mx-auto"></div>
                    </div>
                  ) : systemPowered && isConnected && redeemableTokens.length > 0 ? (
                    <div className={`w-full h-full flex flex-col items-center justify-center animate-fadeIn ${displayShake ? 'animate-shake' : ''} ${displayOffset ? 'animate-offset' : ''} ${severeGlitchMode ? 'animate-distortion-wave' : ''}`}>
                      <p className={`text-[#65ff63] text-xs mb-4 font-mono ${severeGlitchMode ? 'animate-glitch-severe animate-rgb-split' : textGlitchEffect ? 'animate-glitch' : ''}`}>TOKEN DISPONÍVEL PARA RESGATE:</p>
                      
                      <div className={`relative w-full h-3/4 max-w-[200px] max-h-[200px] mx-auto ${severeGlitchMode ? 'animate-glitch' : ''}`}>
                        <Image 
                          src={redeemableTokens[0].image}
                          alt={`NFT #${redeemableTokens[0].id}`}
                          fill
                          className={`rounded object-contain mix-blend-screen ${severeGlitchMode ? 'animate-screen-glitch' : ''}`}
                        />
                        {/* Overlay verde para efeito de terminal */}
                        <div className="absolute inset-0 bg-[#65ff63] opacity-30 mix-blend-color"></div>
                        <div className="absolute inset-0 bg-[linear-gradient(rgba(0,20,0,0.1)_1px,transparent_1px)] bg-[length:2px_2px]"></div>
                        
                        {/* Efeitos de glitch adicionais para a imagem */}
                        {severeGlitchMode && (
                          <>
                            <div className="absolute inset-0 bg-[#ff0000] opacity-5 mix-blend-overlay"></div>
                            <div className="absolute inset-0 left-[2px] bg-[#00ff00] opacity-5 mix-blend-overlay"></div>
                            <div className="absolute inset-0 left-[-2px] bg-[#0000ff] opacity-5 mix-blend-overlay"></div>
                            {/* Novas linhas distorcidas */}
                            <div className="absolute inset-0 left-0 top-[30%] h-[2px] w-full bg-[#65ff63] bg-opacity-20 animate-glitchLine"></div>
                            <div className="absolute inset-0 left-0 top-[60%] h-[3px] w-full bg-[#ff2222] bg-opacity-20 animate-glitchLine"></div>
                            <div className="absolute inset-0 top-0 left-[70%] h-full w-[1px] bg-[#ffffff] bg-opacity-30 animate-glitchVertical"></div>
                          </>
                        )}
                      </div>
                      
                      <p className={`text-[#65ff63] font-mono text-xs mt-4 ${severeGlitchMode ? 'animate-glitch-severe animate-rgb-split' : textGlitchEffect ? 'animate-glitch' : ''}`}>NFT #{redeemableTokens[0].id}</p>
                      <p className={`text-[#65ff63] font-mono text-xs mt-1 opacity-70 ${severeGlitchMode ? 'animate-glitch-severe animate-rgb-split' : textGlitchEffect ? 'animate-glitch' : ''}`}>
                        Será transferido após burn
                      </p>
                    </div>
                  ) : (
                    <div className="text-[#65ff63] text-center font-mono text-xs animate-fadeIn">
                      <span className={`${severeGlitchMode ? 'animate-glitch-severe animate-rgb-split' : textGlitchEffect ? 'animate-glitch' : ''}`}>NENHUM TOKEN DISPONÍVEL PARA RESGATE</span>
                      <p className={`mt-2 opacity-70 ${severeGlitchMode ? 'animate-glitch-severe animate-rgb-split' : textGlitchEffect ? 'animate-glitch' : ''}`}>
                        Queime um token para receber uma recompensa.
                      </p>
                    </div>
                  )}
                </div>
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