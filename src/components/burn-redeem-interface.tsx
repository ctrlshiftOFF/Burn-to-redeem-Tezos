"use client"

import React, { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import Image from 'next/image'
import { useTezos, NFTToken } from '@/context/tezos-context'
import { getSimulationScheme, clearSimulationScheme, type SimulationScheme } from '@/lib/simulation-scheme'
import type { CampaignData } from '@/lib/factory'

export interface CampaignProps {
  campaignId: number
  campaignData: CampaignData
  /** Tokens the user holds that are eligible for burning in this campaign */
  burnTokens: NFTToken[]
  /** The reward token (image, name, id) */
  rewardToken: NFTToken
  /** Current redeem credits for the connected user */
  redeemCredits: number
  /** Call factory.burn(campaign_id, token_id) */
  onBurn: (tokenId: string) => Promise<void>
  /** Call factory.redeem(campaign_id) */
  onRedeem: () => Promise<void>
  /** Callback to refresh campaign data after burn/redeem */
  onRefresh?: () => void
}

// TypewriterText component that implements letter-by-letter typewriter effect
type TypewriterTextProps = {
  text: string;
  delay?: number; // Delay before starting the animation in ms
  speed?: 'normal' | 'slow' | 'fast'; // Animation speed
  glitched?: boolean; // Whether to apply glitch effect
  applyGlitch?: (text: string) => string; // Function to apply glitch to text
  className?: string;
  onComplete?: () => void; // Callback when animation completes
};

const TypewriterText: React.FC<TypewriterTextProps> = ({
  text,
  delay = 0,
  speed = 'normal',
  glitched = false,
  applyGlitch,
  className = '',
  onComplete
}) => {
  const [displayedText, setDisplayedText] = useState('');
  const [isAnimating, setIsAnimating] = useState(true);
  const [animationComplete, setAnimationComplete] = useState(false);
  
  // Determine typing speed in ms per character
  const getCharTime = () => {
    if (speed === 'slow') return 80;   // Slower: 80ms per character
    if (speed === 'fast') return 25;   // Faster: 25ms per character
    return 40;                          // Normal: 40ms per character
  };
  
  useEffect(() => {
    if (!text) return;
    
    // Resetar o estado se o texto mudar
    setDisplayedText('');
    setIsAnimating(true);
    setAnimationComplete(false);
    
    // Aplicar delay antes de iniciar
    const delayTimeout = setTimeout(() => {
      // Get time per character based on speed
      const charTime = getCharTime();
      
      let index = 0;
      const textArray = text.split('');
      
      // Function to add one character at a time
      const typeCharacter = () => {
        if (index < textArray.length) {
          setDisplayedText(prev => prev + textArray[index]);
          index++;
          setTimeout(typeCharacter, charTime);
        } else {
          setIsAnimating(false);
          setAnimationComplete(true);
          if (onComplete) onComplete();
        }
      };
      
      typeCharacter();
    }, delay);
    
    return () => clearTimeout(delayTimeout);
  }, [text, delay, speed, onComplete]);
  
  // Text to display (applying glitch if needed)
  // Ensure applyGlitch is always called with displayedText and returns a string
  const finalText = glitched && applyGlitch && displayedText ? applyGlitch(displayedText) : displayedText || '';
  // Remover quaisquer 'undefined' no final do texto
  const safeText = finalText.replace(/undefined$/,'');
  
  return (
    <span className={`typewriter-container ${className} ${glitched ? 'animate-glitch' : ''}`}>
      {safeText}
      {isAnimating ? <span className="typewriter-cursor"></span> : null}
    </span>
  );
};

export default function BurnRedeemInterface({ campaign }: { campaign?: CampaignProps }) {
  // State for the system
  const [systemPowered, setSystemPowered] = useState(false);
  const [isButtonPressed, setIsButtonPressed] = useState(false);
  const [systemMessage, setSystemMessage] = useState("SISTEMA DESLIGADO");
  const [processStatus, setProcessStatus] = useState("");
  const [displayLog, setDisplayLog] = useState<
    Array<{text: string; isTyping: boolean; isComplete: boolean}>
  >([]);
  const displayRef = useRef<HTMLDivElement>(null);
  const bootTimeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const burnTimeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const isBootingRef = useRef(false);
  
  // Boot state for each display
  const [controlDisplayBooted, setControlDisplayBooted] = useState(false);
  const [burnDisplayBooted, setBurnDisplayBooted] = useState(false);
  const [redeemDisplayBooted, setRedeemDisplayBooted] = useState(false);
  
  // State to control random glitches on the display
  const [displayGlitch, setDisplayGlitch] = useState(false);
  
  // State for selected tokens
  const [selectedBurnToken, setSelectedBurnToken] = useState<NFTToken | null>(null);
  const [selectedRedeemToken, setSelectedRedeemToken] = useState<NFTToken | null>(null);

  // Fase do item queimado no painel central: idle = normal, fragmenting = desfragmentando, gone = sumiu
  const [burnedDisplayPhase, setBurnedDisplayPhase] = useState<'idle' | 'fragmenting' | 'gone'>('idle');
  
  // Simulation scheme (from Create form): real token data + mock metadata
  const [simulationScheme, setSimulationScheme] = useState<SimulationScheme | null>(null);
  useEffect(() => {
    setSimulationScheme(getSimulationScheme());
  }, []);
  
  // State to control intense glitch effects
  const [severeGlitchMode, setSevereGlitchMode] = useState(false);
  const [displayFlicker, setDisplayFlicker] = useState(false);
  const [displayShake, setDisplayShake] = useState(false);
  const [displayOffset, setDisplayOffset] = useState(false);
  const [overlayCrescendo, setOverlayCrescendo] = useState(false);
  
  // Example NFTs for demo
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
  
  // Get state and functions from Tezos context
  const { 
    userAddress, 
    isConnected,
    isConnecting,
    connectWallet, 
    disconnectWallet, 
    error
  } = useTezos();

  // Campaign mode: data from factory (campaign prop)
  // Simulation mode: data from localStorage (simulationScheme)
  // Fallback: exampleNFTs
  const isCampaignMode = !!campaign;
  const effectiveBurnTokens: NFTToken[] = campaign?.burnTokens?.length
    ? campaign.burnTokens
    : simulationScheme?.burnTokens?.length
      ? simulationScheme.burnTokens
      : exampleNFTs;
  const effectiveRedeemTokens: NFTToken[] = campaign?.rewardToken
    ? [campaign.rewardToken]
    : simulationScheme?.rewardToken
      ? [simulationScheme.rewardToken]
      : [];

  // Create state for glitch effect on texts
  const [textGlitchEffect, setTextGlitchEffect] = useState(false);
  // State to store texts with swapped characters during glitch
  const [glitchedTexts, setGlitchedTexts] = useState<{[key: string]: string}>({});

  // Kill switch helpers
  const clearAllBootTimeouts = () => {
    bootTimeoutsRef.current.forEach(clearTimeout);
    bootTimeoutsRef.current = [];
    isBootingRef.current = false;
  };

  const clearAllBurnTimeouts = () => {
    burnTimeoutsRef.current.forEach(clearTimeout);
    burnTimeoutsRef.current = [];
  };

  const performShutdown = () => {
    setSystemPowered(false);
    setSevereGlitchMode(false);
    setOverlayCrescendo(false);
    setDisplayFlicker(false);
    setDisplayShake(false);
    setDisplayOffset(false);
    setDisplayGlitch(false);
    setProcessStatus("");
    setControlDisplayBooted(false);
    setBurnDisplayBooted(false);
    setRedeemDisplayBooted(false);
    setSelectedBurnToken(null);
    setSelectedRedeemToken(null);
    setBurnedDisplayPhase('idle');
    setDisplayLog([]);
    setSystemMessage("SISTEMA DESLIGADO");
    if (isConnected) disconnectWallet();
  };

  // Add message to display with typewriter effect
  const addToDisplay = (message: string) => {
    // Check if message is empty or undefined
    if (!message || !controlDisplayBooted) return;
    
    // Ensure glitch effect is turned off first
    setDisplayGlitch(false);
    
    // Split message into multiple lines if it contains line breaks
    const messages = message.split('\n');
    
    // Add each line with a delay between them
    messages.forEach((line, index) => {
      setTimeout(() => {
        // Faz um pequeno som de terminal ao adicionar texto (opcional)
        if (typeof window !== 'undefined' && systemPowered) {
          try {
            const beep = new Audio('data:audio/wav;base64,UklGRl9vT19XQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YU');
            beep.volume = 0.05;
            beep.play().catch(() => {}); // Ignorar erros de autoplay
          } catch (e) {
            // Ignore audio errors
          }
        }
        
        // Add the new message as a new line in the log, keeping history
        // and limiting total lines to 20
        setDisplayLog(prevLogs => {
          const newLogs = [...prevLogs, { text: line, isTyping: true, isComplete: false }];
          // If we have more than 20 lines, remove the oldest
          return newLogs.length > 20 ? newLogs.slice(newLogs.length - 20) : newLogs;
        });
        
        // Mark animation as complete after typing (time proportional to text length)
        const typingTime = Math.min(Math.max(line.length * 40, 500), 2500); // Tempo entre 500ms e 2500ms
        
        setTimeout(() => {
          setDisplayLog(prevLogs => {
            const newLogs = [...prevLogs];
            // Find the index of the line we just added
            const targetIndex = newLogs.findIndex(item => item.text === line && item.isTyping);
            if (targetIndex >= 0) {
              newLogs[targetIndex] = { 
                ...newLogs[targetIndex], 
                isTyping: false, 
                isComplete: true 
              };
            }
            return newLogs;
          });
        
        // Add occasional glitch effect when messages are added
        if (Math.random() < 0.2) { // 20% de chance
          setTimeout(() => {
            setDisplayGlitch(true);
            setTimeout(() => {
              setDisplayGlitch(false);
            }, 100);
          }, 200); // Delay for glitch after text appears
        }
        }, typingTime);
        
        // Scroll to the end of the display
        setTimeout(() => {
          if (displayRef.current) {
            displayRef.current.scrollTop = displayRef.current.scrollHeight;
          }
        }, 50);
      }, index * 800); // 800ms to allow typewriter animation to finish
    });
  };

  // applyTextGlitch should also return empty string instead of undefined
  const applyTextGlitch = (text: string) => {
    if (!text) return ''; // Ensure we don't return undefined for empty text
    if (!textGlitchEffect && !severeGlitchMode) return text;
    
    // Character substitution table for leet speak
    const leetMap: {[key: string]: string} = {
      'a': '4', 'A': '4',
      'e': '3', 'E': '3',
      'i': '1', 'I': '1',
      'o': '0', 'O': '0',
      's': '5', 'S': '5',
      't': '7', 'T': '7',
      'g': '9', 'G': '9',
      'l': '1', 'L': '1',
      'z': '2', 'Z': '2',
      'B': '8', 'b': '8',
      'C': '(', 'c': '(',
      'h': '#', 'H': '#'
    };
    
    // Error messages that may appear randomly during severe glitch
    const errorMessages = [
      "ERR0R",
      "S0CC0RR0",
      "4JUD4",
      "S15T3M4_C0RRUPT0",
      "KILL_PR0C355",
      "F4T4L_3RR0R",
      "N40_C0NF14V3L",
      "M3M0RY_L34K",
      "D4T4_C0RRUPT",
      "R3B00T_N0W",
      "W4RN1NG",
      "F1L3_N0T_F0UND",
      "15_TH1S_R34L?",
      "5Y5T3M_F41LUR3",
      "C0MM4ND_F41L3D"
    ];
    
    // Se for um glitch severo, chance de mostrar mensagem de erro
    if (severeGlitchMode && Math.random() < 0.4) { // Increased from 30% to 40%
      const randomError = errorMessages[Math.floor(Math.random() * errorMessages.length)];
      return text.substring(0, text.length/2) + " " + randomError + " " + text.substring(text.length/2);
    }
    
    // Para glitch normal, substituir alguns caracteres
    let glitchedText = '';
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      
      // Chance de substituir o caractere
      if (leetMap[char] && Math.random() < (severeGlitchMode ? 0.9 : 0.5)) { 
        glitchedText += leetMap[char];
      } 
      // Chance to insert random character
      else if (severeGlitchMode && Math.random() < 0.15) { 
        const extras = ['#', '$', '%', '!', '@', '*', '^', '&', '<', '>', '|', '~'];
        glitchedText += extras[Math.floor(Math.random() * extras.length)];
        glitchedText += char;
      }
      // Manter caractere original
      else {
        glitchedText += char;
      }
    }
    
    return glitchedText;
  };

  // Function to turn system on/off + connect wallet (kill switch)
  const toggleSystemPower = async () => {
    if (systemPowered || isBootingRef.current) {
      // Kill switch: desligar imediatamente (sistema ligado ou boot em andamento)
      clearAllBootTimeouts();
      clearAllBurnTimeouts();
      setIsButtonPressed(true);
      setSystemMessage("DESLIGANDO...");
      setTimeout(() => {
        setIsButtonPressed(false);
        performShutdown();
      }, 50);
      return;
    }

    // Ligando o sistema
    isBootingRef.current = true;
    setSystemMessage("INICIANDO SISTEMA...");
    setDisplayLog([]);
    setIsButtonPressed(true);

    const scheduleBoot = (cb: () => void, ms: number) => {
      const id = setTimeout(() => {
        if (!isBootingRef.current) return;
        cb();
      }, ms);
      bootTimeoutsRef.current.push(id);
      return id;
    };

    scheduleBoot(() => {
      if (!isBootingRef.current) return;
      setIsButtonPressed(false);
      setSystemPowered(true);
      setSystemMessage("CONECTANDO...");

      scheduleBoot(() => {
        if (!isBootingRef.current) return;
        addToDisplay("INICIANDO SISTEMA...");

        scheduleBoot(() => {
          if (!isBootingRef.current) return;
          addToDisplay("VERIFICANDO HARDWARE...");

          scheduleBoot(() => {
            if (!isBootingRef.current) return;
            addToDisplay("OK");

            scheduleBoot(() => {
              if (!isBootingRef.current) return;
              addToDisplay("CARREGANDO MÃƒâ€œDULOS...");

              scheduleBoot(() => {
                if (!isBootingRef.current) return;
                addToDisplay("MÃƒâ€œDULO DE CONTROLE: OK");

                scheduleBoot(() => {
                  if (!isBootingRef.current) return;
                  setControlDisplayBooted(true);
                  addToDisplay("SISTEMA DE CONTROLE PRONTO");

                  scheduleBoot(() => {
                    if (!isBootingRef.current) return;
                    setBurnDisplayBooted(true);

                    scheduleBoot(() => {
                      if (!isBootingRef.current) return;
                      setRedeemDisplayBooted(true);
            
                        // Auto integration to connect wallet
                        if (!isConnected) {
                          addToDisplay("INICIALIZANDO CONEXÃƒÆ’O...");
                          
                          scheduleBoot(() => {
                            if (!isBootingRef.current) return;
                            addToDisplay("DETECTANDO CARTEIRAS...");
                            
                            scheduleBoot(() => {
                              if (!isBootingRef.current) return;
                              addToDisplay("SOLICITANDO AUTORIZAÃƒâ€¡ÃƒÆ’O...");
                              
                              // Warning that the burn process is irreversible
                              scheduleBoot(() => {
                                if (!isBootingRef.current) return;
                                addToDisplay("AVISO: PROCESSO DE QUEIMA IRREVERSÃƒÂVEL");
                                
                                scheduleBoot(() => {
                                  if (!isBootingRef.current) return;
                                  connectWallet()
                                    .then(() => {})
                                    .catch(() => {
                                      if (isBootingRef.current) addToDisplay("FALHA NA CONEXÃƒÆ’O COM WALLET");
                                    });
                                }, 1500);
                              }, 1000);
                            }, 1000);
                          }, 1000);
                        } else {
                          scheduleBoot(() => {
                            if (!isBootingRef.current) return;
                            addToDisplay("WALLET JÃƒÂ CONECTADA");

                            scheduleBoot(() => {
                              if (!isBootingRef.current) return;
                              addToDisplay("SISTEMA OPERACIONAL");

                              scheduleBoot(() => {
                                if (!isBootingRef.current) return;
                                addToDisplay("AGUARDANDO TOKEN...");
                              }, 800);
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
  };

  // Start burn process (real campaign, mock simulation, or legacy contract)
  const startProcess = async () => {
    if (!systemPowered || !selectedBurnToken) {
      addToDisplay("ERRO: SISTEMA NÃƒÆ’O ESTÃƒÂ PRONTO");
      return;
    }
    const isSimulation = !isCampaignMode && !!simulationScheme;
    if (!isSimulation && !isConnected) {
      addToDisplay("ERRO: CONECTE A WALLET");
      return;
    }
    
    // Activate glow on red button when clicked
    setProcessStatus("burning");
    
    // Ativar efeitos de glitch intensos
    setSevereGlitchMode(true);
    setDisplayFlicker(true);
    setDisplayShake(true);
    setDisplayOffset(true);
    
    if (isSimulation) addToDisplay("[SIMULAÃƒâ€¡ÃƒÆ’O] INICIANDO PROCESSO DE QUEIMA...");
    else addToDisplay("INICIANDO PROCESSO DE QUEIMA...");

    const scheduleBurn = (cb: () => void, ms: number) => {
      const id = setTimeout(cb, ms);
      burnTimeoutsRef.current.push(id);
      return id;
    };

    scheduleBurn(() => {
      addToDisplay(`TOKEN: #${selectedBurnToken.id}`);
      
      scheduleBurn(() => {
        addToDisplay("PREPARANDO TRANSAÃƒâ€¡ÃƒÆ’O...");
        
        try {
          scheduleBurn(() => {
            if (isSimulation) {
              addToDisplay("SIMULAÃƒâ€¡ÃƒÆ’O: TRANSAÃƒâ€¡ÃƒÆ’O MOCK");
            } else {
              addToDisplay("SOLICITANDO ASSINATURA NA CARTEIRA...");
              addToDisplay("CONFIRME NA WALLET PARA QUEIMAR");
            }
            
            scheduleBurn(() => {
              if (!isSimulation) addToDisplay("AGUARDANDO CONFIRMAÃƒâ€¡ÃƒÆ’O NA WALLET");
              
              scheduleBurn(async () => {
                try {
                  if (isCampaignMode && campaign?.onBurn) {
                    await campaign.onBurn(selectedBurnToken.id);
                  } else if (!isSimulation) {
                    addToDisplay("ERRO: MODO NÃƒÆ’O SUPORTADO");
                    throw new Error("No burn handler available");
                  }
                  
                  addToDisplay("ASSINATURA CONFIRMADA!");
                  
                  scheduleBurn(() => {
                    addToDisplay("TRANSMITINDO TRANSAÃƒâ€¡ÃƒÆ’O...");
                    
                    scheduleBurn(() => {
                      addToDisplay("AGUARDANDO CONFIRMAÃƒâ€¡ÃƒÆ’O...");
                      
                      // Simulate even more intense glitch at critical moment
                      setDisplayGlitch(true);
                      
                      scheduleBurn(() => {
                        addToDisplay("TRANSAÃƒâ€¡ÃƒÆ’O CONFIRMADA!");
                        setDisplayGlitch(false);
                        
                        scheduleBurn(() => {
                          addToDisplay("QUEIMA CONCLUÃƒÂDA!");
                          // Item no painel central desfragmenta e some
                          setBurnedDisplayPhase('fragmenting');
                          setOverlayCrescendo(true);
                          
                          // Start reducing glitch effects
                          setDisplayShake(false);
                          
                          scheduleBurn(() => {
                            setOverlayCrescendo(false);
                            setSevereGlitchMode(false);
                            setDisplayFlicker(false);
                          }, 2500);

                          scheduleBurn(() => {
                            setBurnedDisplayPhase('gone');
                          }, 2500);

                          scheduleBurn(() => {
                            addToDisplay("RECEBENDO RECOMPENSA...");
                            setDisplayOffset(false);

                            scheduleBurn(() => {
                              addToDisplay("PROCESSO FINALIZADO");

                              scheduleBurn(() => {
                                  addToDisplay("AGUARDANDO COMANDO");
                                // Turn off all glitch effects
                                setSevereGlitchMode(false);
                                setDisplayFlicker(false);
                                // Deactivate red button glow after completion
                                setProcessStatus("");
                                // Keep burnedDisplayPhase at 'gone' until redeem or power off
                              }, 1000);
                            }, 1000);
                          }, 1000);
                        }, 1000);
                      }, 2000);
                    }, 1000);
                  }, 1000);
                } catch (err) {
                  console.error("Transaction error:", err);
                  addToDisplay("ERRO: FALHA NO PROCESSO");
                  
                  scheduleBurn(() => {
                    addToDisplay("TRANSAÃƒâ€¡ÃƒÆ’O CANCELADA");

                    scheduleBurn(() => {
                      addToDisplay("AGUARDANDO COMANDO");
                      setOverlayCrescendo(false);
                      setSevereGlitchMode(false);
                      setDisplayFlicker(false);
                      setDisplayShake(false);
                      setDisplayOffset(false);
                      // Deactivate red button glow on error
                      setProcessStatus("");
                    }, 1000);
                  }, 1000);
                }
              }, 1000);
            }, 1000);
          }, 1000);
        } catch (err) {
          console.error("Preparation error:", err);
          addToDisplay("ERRO: FALHA NA PREPARAÃƒâ€¡ÃƒÆ’O");
          setOverlayCrescendo(false);
          setSevereGlitchMode(false);
          setDisplayFlicker(false);
          setDisplayShake(false);
          setDisplayOffset(false);
          setProcessStatus("");
        }
      }, 1000);
    }, 1000);
  };

  // Redeem reward (right panel): real campaign, mock simulation.
  // In campaign mode, redeem only needs credits (no selectedBurnToken); after burn the token is gone from the list.
  const hasRedeemCredits = isCampaignMode ? (campaign?.redeemCredits ?? 0) > 0 : true;
  const canRedeem =
    systemPowered &&
    effectiveRedeemTokens.length > 0 &&
    (isCampaignMode
      ? isConnected && hasRedeemCredits
      : (hasRedeemCredits && (!!simulationScheme || isConnected) && !!selectedBurnToken));
  const [redeemStatus, setRedeemStatus] = useState('');
  const doRedeem = async () => {
    if (!canRedeem) return;
    const rewardToken = effectiveRedeemTokens[0];
    setRedeemStatus('redeeming');
    const isSimulation = !isCampaignMode && !!simulationScheme;
    const shutdownAfterRedeem = () => {
      addToDisplay("SISTEMA ENCERRADO");
      setTimeout(() => {
        setSystemPowered(false);
        if (isConnected) disconnectWallet();
        setControlDisplayBooted(false);
        setBurnDisplayBooted(false);
        setRedeemDisplayBooted(false);
        setSelectedBurnToken(null);
        setSelectedRedeemToken(null);
        setBurnedDisplayPhase('idle');
        setDisplayLog([]);
        setSystemMessage("SISTEMA DESLIGADO");
        setRedeemStatus('');
        if (campaign?.onRefresh) campaign.onRefresh();
      }, 1500);
    };
    if (isCampaignMode && campaign?.onRedeem) {
      try {
        addToDisplay("INICIANDO RESGATE...");
        addToDisplay(`TOKEN #${rewardToken.id}: ${rewardToken.name}`);
        await campaign.onRedeem();
        addToDisplay("RESGATE CONFIRMADO!");
        shutdownAfterRedeem();
      } catch (err) {
        console.error(err);
        addToDisplay("ERRO NO RESGATE");
        setRedeemStatus('');
      }
    } else if (isSimulation) {
      addToDisplay("[SIMULAÃƒâ€¡ÃƒÆ’O] RESGATANDO RECOMPENSA...");
      addToDisplay(`TOKEN #${rewardToken.id}: ${rewardToken.name}`);
      setTimeout(() => {
        addToDisplay("RESGATE CONCLUÃƒÂDO (MOCK)");
        setRedeemStatus('');
        shutdownAfterRedeem();
      }, 1500);
    } else {
      addToDisplay("ERRO: MODO NÃƒÆ’O SUPORTADO");
      setRedeemStatus('');
    }
  };

  // Update system message when connection state changes
  useEffect(() => {
    if (!systemPowered) return;
    
    if (isConnecting) {
      addToDisplay("SOLICITANDO CONEXÃƒÆ’O...");
    } else if (isConnected && userAddress) {
      addToDisplay("CONEXÃƒÆ’O ESTABELECIDA");
      
      setTimeout(() => {
        const addressShort = userAddress.substring(0, 6) + "..." + userAddress.substring(userAddress.length - 4);
        addToDisplay("WALLET: " + addressShort);
        
        setTimeout(() => {
          addToDisplay("VERIFICANDO TOKENS...");
          
          setTimeout(() => {
            if (effectiveBurnTokens.length > 0) {
              addToDisplay(`${effectiveBurnTokens.length} TOKENS DISPONÃƒÂVEIS`);
            } else {
              addToDisplay("NENHUM TOKEN DISPONÃƒÂVEL");
            }
            
            if (isCampaignMode && campaign) {
              addToDisplay(`CAMPANHA #${campaign.campaignId}`);
              if (campaign.redeemCredits > 0) {
                addToDisplay(`CRÃƒâ€°DITOS DE RESGATE: ${campaign.redeemCredits}`);
              }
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
  }, [isConnected, isConnecting, userAddress, error, systemPowered]);

  // Add useEffect for occasional glitch effect
  useEffect(() => {
    if (!systemPowered) return;
    
    // Function to generate random glitches
    const glitchInterval = setInterval(() => {
      const shouldGlitch = Math.random() < 0.2; // 20% de chance de glitch
      if (shouldGlitch) {
        setDisplayGlitch(true);
        // Turn off glitch after a short period
        setTimeout(() => {
          setDisplayGlitch(false);
        }, 150 + Math.random() * 200); // Entre 150-350ms
      }
    }, 3000); // Verifica a cada 3 segundos
    
    return () => clearInterval(glitchInterval);
  }, [systemPowered]);

  // Add useEffect for glitch effect on texts
  useEffect(() => {
    if (!systemPowered) return;
    
    // Function to generate random glitches nos textos
    const textGlitchInterval = setInterval(() => {
      const shouldGlitch = Math.random() < 0.15; // 15% de chance de glitch
      if (shouldGlitch) {
        setTextGlitchEffect(true);
        // Turn off glitch after a short period
        setTimeout(() => {
          setTextGlitchEffect(false);
        }, 400); // Increased from 150ms to 400ms
      }
    }, 3000);
    
    return () => clearInterval(textGlitchInterval);
  }, [systemPowered]);

  // Banner and scheme name: real campaign, simulation or placeholder

  return (
    <div className="h-screen w-full bg-[#03622c] relative overflow-hidden flex flex-col">
      {/* Background: imagem preenche todo o viewport */}
      <div className="absolute inset-0 z-0">
        <div className={`absolute inset-0 bg-[#03622c] z-0 transition-opacity duration-500 ${systemPowered ? 'opacity-80' : 'opacity-20'}`} aria-hidden />
        <div
          className={`absolute inset-0 z-10 bg-cover bg-center bg-no-repeat transition-opacity duration-500 ${systemPowered ? 'opacity-100' : 'opacity-15'}`}
          style={{
            backgroundImage: 'url("/toxic-img.jpg")',
            backgroundAttachment: 'fixed',
          }}
          aria-hidden
        />
        {/* Overlay escuro no background quando desligado: quase completamente escuro */}
        {!systemPowered && (
          <div className="absolute inset-0 z-[25] bg-black opacity-90 pointer-events-none" aria-hidden />
        )}
        {/* Overlay preto com gradiente radial. Flicker irregular durante Burn; crescendo/explosão ao final. */}
        <div
          className={`absolute inset-0 z-20 pointer-events-none ${overlayCrescendo ? 'animate-overlay-crescendo' : severeGlitchMode ? 'animate-overlay-flicker' : ''}`}
          aria-hidden
          style={
            overlayCrescendo || severeGlitchMode
              ? undefined
              : {
                  background: 'radial-gradient(ellipse 80% 60% at 50% 90%, transparent 0%, rgba(0,0,0,0.4) 60%, rgba(0,0,0,0.7) 100%)',
                }
          }
        />
        {/* Blackout do background: luz do fundo desliga por completo às vezes durante Burn */}
        {severeGlitchMode && !overlayCrescendo && (
          <div
            className="absolute inset-0 z-30 pointer-events-none bg-black animate-overlay-blackout"
            aria-hidden
          />
        )}
      </div>
      {/* Overlay na frente (20%) quando desligado */}
      {!systemPowered && (
        <div className="absolute inset-0 z-[60] pointer-events-none bg-black opacity-40" aria-hidden />
      )}
      {/* Cables - FORA do container, viewport inteira, atrás de tudo */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
        style={{ zIndex: 5 }}
        viewBox="-3000 0 8000 1000"
        preserveAspectRatio="none"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {systemPowered ? (
            <>
              {/* Fluxo de energia: ligado. Durante Burn: velocidade 2x (dur 1.5s/3s) */}
              <linearGradient id="cableGradGreen" x1="-3500" y1="0" x2="6500" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#001a00" />
                <stop offset="0.5%" stopColor="#00ff00">
                  <animate attributeName="offset" values="0.005;0.5" dur={severeGlitchMode ? "1.2s" : "3s"} repeatCount="indefinite" keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="5%" stopColor="#001a00">
                  <animate attributeName="offset" values="0.05;0.55" dur={severeGlitchMode ? "1.2s" : "3s"} repeatCount="indefinite" keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="6%" stopColor="#00ff00">
                  <animate attributeName="offset" values="0.005;0.5" dur={severeGlitchMode ? "1.2s" : "3s"} repeatCount="indefinite" begin={severeGlitchMode ? "0.3s" : "0.75s"} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="10%" stopColor="#001a00">
                  <animate attributeName="offset" values="0.05;0.55" dur={severeGlitchMode ? "1.2s" : "3s"} repeatCount="indefinite" begin={severeGlitchMode ? "0.3s" : "0.75s"} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="50%" stopColor="#001a00" />
                {/* Direita: pulso 2 (trail mais longo ~5%) */}
                <stop offset="91%" stopColor="#001a00">
                  <animate attributeName="offset" values="0.91;0.45" dur={severeGlitchMode ? "1.2s" : "3s"} repeatCount="indefinite" begin={severeGlitchMode ? "0.3s" : "0.5s"} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="94%" stopColor="#00ff00">
                  <animate attributeName="offset" values="1;0.5" dur={severeGlitchMode ? "1.2s" : "3s"} repeatCount="indefinite" begin={severeGlitchMode ? "0.3s" : "0.5s"} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="96%" stopColor="#00aa00">
                  <animate attributeName="offset" values="1;0.47" dur={severeGlitchMode ? "1.2s" : "3s"} repeatCount="indefinite" begin={severeGlitchMode ? "0.3s" : "0.5s"} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                {/* Direita: pulso 1 (trail mais longo ~5%) */}
                <stop offset="96.5%" stopColor="#001a00">
                  <animate attributeName="offset" values="0.94;0.47" dur={severeGlitchMode ? "1.2s" : "3s"} repeatCount="indefinite" keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="98%" stopColor="#00ff00">
                  <animate attributeName="offset" values="1;0.5" dur={severeGlitchMode ? "1.2s" : "3s"} repeatCount="indefinite" keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="99.5%" stopColor="#00aa00">
                  <animate attributeName="offset" values="1;0.48" dur={severeGlitchMode ? "1.2s" : "3s"} repeatCount="indefinite" keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="100%" stopColor="#001a00" />
              </linearGradient>
              <linearGradient id="cableGradDarkGreen" x1="-3500" y1="0" x2="6500" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#001a08" />
                <stop offset="0.5%" stopColor="#016815">
                  <animate attributeName="offset" values="0.008;0.5" dur={severeGlitchMode ? "2.5s" : "6s"} repeatCount="indefinite" keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="5%" stopColor="#001a08">
                  <animate attributeName="offset" values="0.05;0.55" dur={severeGlitchMode ? "2.5s" : "6s"} repeatCount="indefinite" keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="6%" stopColor="#016815">
                  <animate attributeName="offset" values="0.008;0.5" dur={severeGlitchMode ? "2.5s" : "6s"} repeatCount="indefinite" begin={severeGlitchMode ? "0.625s" : "1.5s"} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="10%" stopColor="#001a08">
                  <animate attributeName="offset" values="0.05;0.55" dur={severeGlitchMode ? "2.5s" : "6s"} repeatCount="indefinite" begin={severeGlitchMode ? "0.625s" : "1.5s"} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="50%" stopColor="#001a08" />
                <stop offset="91%" stopColor="#001a08">
                  <animate attributeName="offset" values="0.91;0.45" dur={severeGlitchMode ? "2.5s" : "6s"} repeatCount="indefinite" begin={severeGlitchMode ? "0.625s" : "1.5s"} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="94%" stopColor="#028a1a">
                  <animate attributeName="offset" values="1;0.5" dur={severeGlitchMode ? "2.5s" : "6s"} repeatCount="indefinite" begin={severeGlitchMode ? "0.625s" : "1.5s"} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="96%" stopColor="#016815">
                  <animate attributeName="offset" values="1;0.47" dur={severeGlitchMode ? "2.5s" : "6s"} repeatCount="indefinite" begin={severeGlitchMode ? "0.625s" : "1.5s"} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="96.5%" stopColor="#001a08">
                  <animate attributeName="offset" values="0.94;0.47" dur={severeGlitchMode ? "2.5s" : "6s"} repeatCount="indefinite" keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="98%" stopColor="#028a1a">
                  <animate attributeName="offset" values="1;0.5" dur={severeGlitchMode ? "2.5s" : "6s"} repeatCount="indefinite" keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="99.5%" stopColor="#016815">
                  <animate attributeName="offset" values="1;0.48" dur={severeGlitchMode ? "2.5s" : "6s"} repeatCount="indefinite" keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="100%" stopColor="#001a08" />
              </linearGradient>
              <linearGradient id="cableGradDark" x1="-3500" y1="0" x2="6500" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#000" />
                <stop offset="0.5%" stopColor="#222">
                  <animate attributeName="offset" values="0.01;0.5" dur={severeGlitchMode ? "2.5s" : "6s"} repeatCount="indefinite" keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="5%" stopColor="#000">
                  <animate attributeName="offset" values="0.05;0.55" dur={severeGlitchMode ? "2.5s" : "6s"} repeatCount="indefinite" keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="6%" stopColor="#222">
                  <animate attributeName="offset" values="0.01;0.5" dur={severeGlitchMode ? "2.5s" : "6s"} repeatCount="indefinite" begin={severeGlitchMode ? "0.625s" : "1.5s"} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="10%" stopColor="#000">
                  <animate attributeName="offset" values="0.05;0.55" dur={severeGlitchMode ? "2.5s" : "6s"} repeatCount="indefinite" begin={severeGlitchMode ? "0.625s" : "1.5s"} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="50%" stopColor="#000" />
                <stop offset="91%" stopColor="#000">
                  <animate attributeName="offset" values="0.91;0.45" dur={severeGlitchMode ? "2.5s" : "6s"} repeatCount="indefinite" begin={severeGlitchMode ? "0.625s" : "1.5s"} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="94%" stopColor="#333">
                  <animate attributeName="offset" values="1;0.5" dur={severeGlitchMode ? "2.5s" : "6s"} repeatCount="indefinite" begin={severeGlitchMode ? "0.625s" : "1.5s"} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="96%" stopColor="#111">
                  <animate attributeName="offset" values="1;0.47" dur={severeGlitchMode ? "2.5s" : "6s"} repeatCount="indefinite" begin={severeGlitchMode ? "0.625s" : "1.5s"} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="96.5%" stopColor="#000">
                  <animate attributeName="offset" values="0.94;0.47" dur={severeGlitchMode ? "2.5s" : "6s"} repeatCount="indefinite" keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="98%" stopColor="#333">
                  <animate attributeName="offset" values="1;0.5" dur={severeGlitchMode ? "2.5s" : "6s"} repeatCount="indefinite" keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="99.5%" stopColor="#111">
                  <animate attributeName="offset" values="1;0.48" dur={severeGlitchMode ? "2.5s" : "6s"} repeatCount="indefinite" keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
                </stop>
                <stop offset="100%" stopColor="#000" />
              </linearGradient>
            </>
          ) : (
            <>
              {/* Desligado — cabos estáticos, sem fluxo */}
              <linearGradient id="cableGradGreen" x1="-3500" y1="0" x2="6500" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#001a00" />
                <stop offset="100%" stopColor="#001a00" />
              </linearGradient>
              <linearGradient id="cableGradDarkGreen" x1="-3500" y1="0" x2="6500" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#001a08" />
                <stop offset="100%" stopColor="#001a08" />
              </linearGradient>
              <linearGradient id="cableGradDark" x1="-3500" y1="0" x2="6500" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#000" />
                <stop offset="100%" stopColor="#000" />
              </linearGradient>
            </>
          )}
          <filter id="cableGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="cableGlowBurn" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="8" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {/* Cable 2 - glow (variação de tamanho) quando Burn */}
        {severeGlitchMode && systemPowered && (
          <>
            <path
              d="M -3200,350 C -2700,400 -2200,280 -1700,340 S -700,260 -200,320 S 1300,380 1800,300 S 2800,360 3300,280 S 4300,340 4800,300 S 5800,350 6200,320"
              stroke="url(#cableGradGreen)" strokeWidth="42" strokeLinecap="round" opacity="0.5" filter="url(#cableGlowBurn)"
            />
            <path
              d="M -3400,530 C -2000,470 -2400,590 -1900,520 S -900,450 -400,530 S 1100,610 1600,540 S 2600,470 3100,550 S 4100,630 4600,560 S 5600,490 6100,530"
              stroke="url(#cableGradDarkGreen)" strokeWidth="95" strokeLinecap="round" opacity="0.45" filter="url(#cableGlowBurn)"
            />
            <path
              d="M -3300,700 C -2800,640 -2300,760 -1800,690 S -800,620 -300,700 S 1200,780 1700,710 S 2700,640 3200,720 S 4200,800 4700,730 S 5700,660 6200,700"
              stroke="url(#cableGradGreen)" strokeWidth="72" strokeLinecap="round" opacity="0.5" filter="url(#cableGlowBurn)"
            />
          </>
        )}
        {/* Cable 2 - S suaves */}
        <path
          d="M -3200,350 C -2700,400 -2200,280 -1700,340 S -700,260 -200,320 S 1300,380 1800,300 S 2800,360 3300,280 S 4300,340 4800,300 S 5800,350 6200,320"
          stroke="url(#cableGradDark)" strokeWidth="20" strokeLinecap="round" strokeLinejoin="round" opacity={systemPowered ? 1 : 0.5}
          filter={severeGlitchMode ? "url(#cableGlowBurn)" : undefined}
        />
        <path
          d="M -3200,350 C -2700,400 -2200,280 -1700,340 S -700,260 -200,320 S 1300,380 1800,300 S 2800,360 3300,280 S 4300,340 4800,300 S 5800,350 6200,320"
          stroke="url(#cableGradGreen)" strokeWidth="21" strokeLinecap="round" opacity={systemPowered ? 1 : 0.5}
          filter={severeGlitchMode ? "url(#cableGlowBurn)" : undefined}
        />
        {/* Cable 3 - curvas fluidas */}
        <path
          d="M -3400,530 C -2000,470 -2400,590 -1900,520 S -900,450 -400,530 S 1100,610 1600,540 S 2600,470 3100,550 S 4100,630 4600,560 S 5600,490 6100,530"
          stroke="url(#cableGradDark)" strokeWidth="60" strokeLinecap="round" strokeLinejoin="round" opacity={systemPowered ? 1 : 0.5}
          filter={severeGlitchMode ? "url(#cableGlowBurn)" : undefined}
        />
        <path
          d="M -3400,530 C -2000,470 -2400,590 -1900,520 S -900,450 -400,530 S 1100,610 1600,540 S 2600,470 3100,550 S 4100,630 4600,560 S 5600,490 6100,530"
          stroke="url(#cableGradDarkGreen)" strokeWidth="58" strokeLinecap="round" opacity={systemPowered ? 1 : 0.5}
          filter={severeGlitchMode ? "url(#cableGlowBurn)" : undefined}
        />
        {/* Cable 4 - ondulações suaves */}
        <path
          d="M -3300,700 C -2800,640 -2300,760 -1800,690 S -800,620 -300,700 S 1200,780 1700,710 S 2700,640 3200,720 S 4200,800 4700,730 S 5700,660 6200,700"
          stroke="url(#cableGradDark)" strokeWidth="40" strokeLinecap="round" strokeLinejoin="round" opacity={systemPowered ? 1 : 0.5}
          filter={severeGlitchMode ? "url(#cableGlowBurn)" : undefined}
        />
        <path
          d="M -3300,700 C -2800,640 -2300,760 -1800,690 S -800,620 -300,700 S 1200,780 1700,710 S 2700,640 3200,720 S 4200,800 4700,730 S 5700,660 6200,700"
          stroke="url(#cableGradGreen)" strokeWidth="41" strokeLinecap="round" opacity={systemPowered ? 1 : 0.5}
          filter={severeGlitchMode ? "url(#cableGlowBurn)" : undefined}
        />
  
      
      </svg>
      {/* Container principal: tudo cabe no viewport, sem scroll */}
      <div className="relative z-20 flex flex-col flex-1 min-h-0 w-full max-w-7xl mx-auto px-3 py-2 sm:p-4 md:p-6 gap-2 sm:gap-4 overflow-hidden">
        {/* Three panels: take remaining space and shrink to fit */}
        <div className="flex-1 min-h-0 flex flex-row items-center justify-center w-full gap-2 sm:gap-4 md:gap-6 py-[3vh] sm:py-[4vh]">
          {/* Left control panel: display and buttons */}
          <div className="h-[90%] aspect-[16/16] min-w-0 bg-zinc-800 rounded-lg border-2 border-zinc-600 p-2 sm:p-3 relative z-10 transform skew-x-2 shadow-xl flex flex-col">
            <div className="absolute top-3 left-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500"></div>
            <div className="absolute top-3 right-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500"></div>
            <div className="absolute bottom-3 left-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500"></div>
            <div className="absolute bottom-3 right-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500"></div>
            
            {/* Display digital estilo LCD verde */}
            <div className={`w-full border-2 border-zinc-800 rounded-lg p-0 font-mono min-h-0 flex-1 flex flex-col relative overflow-hidden mb-2 sm:mb-4 flex-shrink-0 ${
              systemPowered && controlDisplayBooted ? 'shadow-[0_0_10px_3px_rgba(0,255,0,0.15)]' : ''
            }`}>
              {/* Estrutura do LCD - fundo verde escuro mesmo quando desligado */}
              <div className="absolute inset-0 bg-[#0a290a] pointer-events-none"></div>
              
              {systemPowered && (
                <>
                  <div className="absolute inset-0 bg-[#126d12] box-border border border-[#1a8f1a] pointer-events-none"></div>
                  
                  {/* LCD texture effect */}
                  <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,50,0,0.1)_1px,transparent_1px)] bg-[length:3px_3px] pointer-events-none"></div>
                  <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(0,50,0,0.1)_1px,transparent_1px)] bg-[length:3px_3px] pointer-events-none"></div>
                  
                  {/* Scan line effect */}
                  <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(0,0,0,0.07)_1px,transparent_1px)] bg-[length:100%_3px] pointer-events-none"></div>
                  
                  {/* Adicionando o efeito de scanline a todos os displays */}
                  <div className="scanline-effect"></div>
                  
                  {/* Glitch effect for severe mode */}
                  {severeGlitchMode && (
                    <>
                      <div className="absolute inset-0 bg-[#65ff63] opacity-5 mix-blend-screen"></div>
                      <div className="absolute h-[1px] w-full bg-white opacity-40 top-[33%] left-0 animate-pulse"></div>
                      <div className="absolute h-[1px] w-full bg-white opacity-30 top-[78%] left-0 animate-pulse" style={{ animationDelay: '0.3s' }}></div>
                    </>
                  )}
                  
                  {/* Flicker effect for severe mode */}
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
              
              {/* Borda do display - SEMPRE VISÃƒÂVEL */}
              <div className="border-b-2 border-zinc-800 py-1 px-2 bg-[#0c3d0c] bg-opacity-90 relative z-10 flex-shrink-0">
                <div className="text-xs text-[#6bd865] flex justify-between items-center">
                  <span className={`font-bold tracking-widest ${!systemPowered ? 'opacity-0' : ''} ${severeGlitchMode ? 'animate-glitch-severe' : textGlitchEffect ? 'animate-glitch' : ''}`}>
                    {systemPowered ? (
                      <TypewriterText 
                        text="LCD_TERMINAL" 
                        glitched={severeGlitchMode || textGlitchEffect} 
                        applyGlitch={applyTextGlitch} 
                        speed="fast" 
                      />
                    ) : (
                      <></>
                    )}
                  </span>
                  <span className={`h-2 w-2 rounded-full ${systemPowered ? 'bg-green-400 animate-pulse' : 'bg-red-500'} ${severeGlitchMode ? 'animate-pulse' : ''}`}></span>
                </div>
              </div>
              
              {/* Menu interno do terminal */}
              <div className={`border-b border-[#1a8f1a]/60 px-2 py-1.5 flex-shrink-0 flex flex-wrap items-center gap-1.5 justify-between ${
                systemPowered && controlDisplayBooted ? 'bg-[#0c3d0c]' : 'bg-[#0a290a]'
              }`}>
                <div className="flex items-center gap-1">
                  <span className="text-[9px] font-mono text-[#65ff63]/80 uppercase tracking-wider">Campanhas</span>
                  <div className="h-2.5 w-px bg-[#65ff63]/40" />
                  <Link
                    href="/create"
                    className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold border ${
                      systemPowered && controlDisplayBooted
                        ? 'border-[#65ff63] bg-[#126d12] text-[#65ff63] hover:bg-[#14532d]'
                        : 'border-[#2a5f2a] bg-[#0a290a] text-[#2a5f2a]'
                    } transition-colors`}
                  >
                    Create
                  </Link>
                  <Link
                    href="/minhas-campanhas"
                    className={`px-1.5 py-0.5 rounded text-[9px] font-mono border ${
                      systemPowered && controlDisplayBooted
                        ? 'border-[#65ff63]/50 bg-transparent text-[#65ff63]/90 hover:bg-[#14532d]/30'
                        : 'border-[#2a5f2a]/50 bg-transparent text-[#2a5f2a]'
                    } transition-colors`}
                  >
                    Ver
                  </Link>
                </div>
                <div className="flex items-center gap-1">
                  {typeof process.env.NEXT_PUBLIC_PLATFORM_WALLET === 'string' &&
                    process.env.NEXT_PUBLIC_PLATFORM_WALLET.length > 0 &&
                    isConnected &&
                    userAddress === process.env.NEXT_PUBLIC_PLATFORM_WALLET && (
                      <Link
                        href="/admin"
                        className="px-1.5 py-0.5 rounded text-[9px] font-mono border border-amber-500/60 bg-amber-950/30 text-amber-400 hover:bg-amber-900/40 transition-colors"
                      >
                        Admin
                      </Link>
                    )}
                  {!isCampaignMode && simulationScheme && (
                    <Link
                      href="/create"
                      onClick={() => { clearSimulationScheme(); setSimulationScheme(null); }}
                      className="text-[9px] text-[#65ff63] hover:underline"
                    >
                      Exit sim
                    </Link>
                  )}
                </div>
              </div>
              
              {/* Display content with vertical scroll */}
              <div 
                ref={displayRef}
                className={`flex-1 p-2 px-3 text-[10px] sm:text-xs overflow-y-auto relative z-10 ${
                  systemPowered && controlDisplayBooted ? 'text-[#65ff63] bg-[#126d12]' : 'text-[#0a290a] bg-[#0a290a]'
                } ${displayGlitch ? 'animate-textDistortion' : ''} ${severeGlitchMode ? 'animate-screen-glitch glitch-effect-container' : ''}`}
                style={{ 
                  textShadow: systemPowered && controlDisplayBooted ? '0 0 6px rgba(101, 255, 99, 0.8)' : 'none',
                  fontFamily: 'monospace',
                  letterSpacing: '0.06em',
                  lineHeight: '1.5',
                  fontWeight: '500',
                  scrollbarWidth: 'thin',
                  scrollbarColor: '#166534 #14532d',
                  maxHeight: '100%',
                  display: 'flex',
                  flexDirection: 'column'
                }}
              >
                {/* Occasional glitch effect */}
                {displayGlitch && (
                  <>
                    <div className="absolute inset-0 bg-[#65ff63] bg-opacity-5 z-20"></div>
                    <div className="absolute left-0 top-[33%] h-[2px] w-full bg-[#65ff63] bg-opacity-10 z-20 animate-glitchLine"></div>
                    <div className="absolute left-[25%] top-0 h-full w-[2px] bg-[#65ff63] bg-opacity-10 z-20 animate-glitchVertical"></div>
                  </>
                )}
                
                {/* Text content Ã¢â‚¬â€ typewriter effect version */}
                <div className={`w-full flex-1 overflow-y-auto ${displayShake ? 'animate-shake' : ''} ${displayOffset ? 'animate-offset' : ''} ${severeGlitchMode ? 'animate-distortion-wave' : ''}`}>
                  {displayLog.map((logItem, index) => (
                    <div 
                      key={`line-${index}-${logItem.text}`} 
                      className="mb-2 flex items-start"
                    >
                      {/* Prefixo de terminal > */}
                      <span className={`text-[#8eff8c] mr-2 inline-block animate-pulse ${severeGlitchMode ? 'animate-glitch-severe' : ''}`}>
                        {'>'}
                      </span>
                      
                      {/* Text content with blinking cursor at the end */}
                      <div className={`relative inline-block ${textGlitchEffect || severeGlitchMode ? 'animate-glitch' : ''} ${severeGlitchMode ? 'animate-rgb-split' : ''}`}>
                        {logItem.isTyping ? (
                          <TypewriterText 
                            text={logItem.text} 
                            glitched={textGlitchEffect || severeGlitchMode} 
                            applyGlitch={applyTextGlitch}
                            speed="normal"
                          />
                        ) : (
                          <span>{applyTextGlitch(logItem.text).replace(/undefined$/,'')}</span>
                        )}
                        {logItem.isTyping && (
                        <span className={`inline-block h-[10px] w-[6px] bg-[#65ff63] ml-1 animate-pulse opacity-80 ${severeGlitchMode ? 'animate-glitch-severe' : ''}`}></span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              
              {/* Reflection effect */}
              {systemPowered && controlDisplayBooted && (
                <>
                  <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-white opacity-5 pointer-events-none"></div>
                  <div className="absolute inset-x-0 top-0 h-8 bg-white opacity-5 transform origin-top scale-y-75 pointer-events-none"></div>
                </>
              )}
            </div>
            
            {/* Botão ON/OFF - exatamente ao centro */}
            <div className="flex justify-center w-full mt-auto">
              <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center flex-shrink-0">
                {/* Metal button base Ã¢â‚¬â€ now outside motion */}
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
                  {/* Button reflection */}
                  <div className="absolute top-1/4 left-1/4 w-1/4 h-1/4 bg-white opacity-20 rounded-full"></div>
                  
                  {/* Classic power icon */}
                  <svg className={`w-8 h-8 ${systemPowered ? 'text-white' : 'text-zinc-300'} opacity-70`} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3v10M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z"></path>
                  </svg>
                  
                  {/* Brilho externo */}
                  <div className={`absolute inset-[-5px] rounded-full ${systemPowered ? 'bg-green-500 opacity-30 animate-pulse' : 'bg-transparent'}`}></div>
                </motion.button>
              </div>
            </div>
            
            {/* Button label (ON/OFF) */}
            <div className="flex justify-center w-full mt-2 text-xs text-zinc-400">
              <div className="flex flex-col items-center w-20">
                <span className="mt-1">ON/OFF</span>
              </div>
            </div>
          </div>
          
          {/* Painel central: BURN NFT */}
          <div className="h-[90%] aspect-[16/16] min-w-0 bg-zinc-800 rounded-lg border-2 border-zinc-600 p-2 sm:p-3 relative z-10 transform skew-x-2 shadow-xl flex flex-col">
            <div className="absolute top-3 left-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500"></div>
            <div className="absolute top-3 right-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500"></div>
            <div className="absolute bottom-3 left-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500"></div>
            <div className="absolute bottom-3 right-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500"></div>
            
            {/* Display digital estilo LCD verde para o NFT de burn */}
            <div className={`w-full border-2 border-zinc-800 rounded-lg p-0 font-mono min-h-0 flex-1 flex flex-col relative overflow-hidden ${
              systemPowered && burnDisplayBooted ? 'shadow-[0_0_10px_3px_rgba(0,255,0,0.15)]' : ''
            }`}>
              {/* Estrutura do LCD - fundo verde escuro mesmo quando desligado */}
              <div className="absolute inset-0 bg-[#0a290a] pointer-events-none"></div>
              
              {systemPowered && (
                <>
                  <div className="absolute inset-0 bg-[#126d12] box-border border border-[#1a8f1a] pointer-events-none"></div>
                  
                  {/* LCD texture effect */}
                  <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,50,0,0.1)_1px,transparent_1px)] bg-[length:3px_3px] pointer-events-none"></div>
                  <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(0,50,0,0.1)_1px,transparent_1px)] bg-[length:3px_3px] pointer-events-none"></div>
                  
                  {/* Scan line effect */}
                  <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(0,0,0,0.07)_1px,transparent_1px)] bg-[length:100%_3px] pointer-events-none"></div>
                  
                  {/* Adicionando o efeito de scanline a todos os displays */}
                  <div className="scanline-effect"></div>
                  
                  {/* Glitch effect for severe mode */}
                  {severeGlitchMode && (
                    <>
                      <div className="absolute inset-0 bg-[#65ff63] opacity-5 mix-blend-screen"></div>
                      <div className="absolute h-[1px] w-full bg-white opacity-40 top-[45%] left-0 animate-pulse"></div>
                      <div className="absolute h-[1px] w-full bg-white opacity-30 top-[63%] left-0 animate-pulse" style={{ animationDelay: '0.5s' }}></div>
                    </>
                  )}
                  
                  {/* Flicker effect for severe mode */}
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
                  <span className={`font-bold tracking-widest ${!systemPowered ? 'opacity-0' : ''} ${severeGlitchMode ? 'animate-glitch-severe' : textGlitchEffect ? 'animate-glitch' : ''}`}>
                    {systemPowered && burnDisplayBooted ? (
                      <TypewriterText 
                        text="BURN_SELECTION" 
                        glitched={severeGlitchMode || textGlitchEffect} 
                        applyGlitch={applyTextGlitch} 
                        speed="fast" 
                      />
                    ) : (
                      <></>
                    )}
                  </span>
                  <span className={`h-2 w-2 rounded-full ${systemPowered ? 'bg-green-400 animate-pulse' : 'bg-red-500'} ${severeGlitchMode ? 'animate-pulse' : ''}`}></span>
                </div>
              </div>
              
              {/* Selection menu Ã¢â‚¬â€ only visible after init (simulation does not require wallet) */}
              {systemPowered && burnDisplayBooted && (isCampaignMode || simulationScheme || isConnected) && (
                <div className="px-3 py-2 border-b border-zinc-800 bg-[#0a330a] z-10 flex-shrink-0">
                  <div className={`${severeGlitchMode ? 'animate-screen-glitch glitch-effect-container' : ''} ${displayShake ? 'animate-shake' : ''} ${displayOffset ? 'animate-offset' : ''}`}>
                    <select 
                      className={`w-full bg-[#0a290a] font-mono text-xs rounded border border-[#208020] focus:border-[#65ff63] focus:outline-none appearance-none p-1.5 ${
                        systemPowered && isConnected ? 'text-[#65ff63]' : 'text-[#2a5f2a]'
                      } ${severeGlitchMode ? 'animate-rgb-split' : ''}`}
                      onChange={(e) => {
                        if (systemPowered) {
                          const selected = effectiveBurnTokens.find(token => token.id === e.target.value);
                          setSelectedBurnToken(selected || null);
                          if (selected) {
                            addToDisplay(`SELECIONADO: TOKEN #${selected.id}`);
                          }
                        }
                      }}
                      value={selectedBurnToken?.id || ''}
                      disabled={!systemPowered || (!isCampaignMode && !simulationScheme && !isConnected)}
                    >
                      <option value="" className={`bg-black text-[#65ff63] ${severeGlitchMode ? 'animate-glitch-severe' : textGlitchEffect ? 'animate-glitch' : ''}`}>SELECIONE UM TOKEN PARA QUEIMAR</option>
                      {effectiveBurnTokens.map(token => (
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

              {/* Display content with NFT view or boot message */}
              <div className={`flex-grow flex items-center justify-center p-3 relative z-10 ${systemPowered && burnDisplayBooted ? 'bg-[#126d12]' : 'bg-[#0a290a]'}`}>
                <div className={`${severeGlitchMode ? 'animate-screen-glitch glitch-effect-container' : ''}`}>
                  {!systemPowered ? (
                    <div className="text-[#0a290a]">DESLIGADO</div>
                  ) : !burnDisplayBooted ? (
                    <div className="text-[#65ff63] text-center p-4 font-mono text-xs flex flex-col items-center justify-center animate-fadeIn">
                      <div className={`mb-4 ${severeGlitchMode ? 'animate-glitch-severe animate-rgb-split' : textGlitchEffect ? 'animate-glitch' : ''}`}>
                        <TypewriterText text="INICIALIZANDO MÃƒâ€œDULO BURN..." glitched={severeGlitchMode || textGlitchEffect} applyGlitch={applyTextGlitch} />
                      </div>
                      <div className="w-16 h-16 border-4 border-[#65ff63] border-t-transparent rounded-full animate-spin"></div>
                    </div>
                  ) : !isCampaignMode && !simulationScheme && !isConnected ? (
                    <div className="text-[#65ff63] text-center p-4 font-mono text-xs">
                      <span className={`${severeGlitchMode ? 'animate-glitch-severe animate-rgb-split' : textGlitchEffect ? 'animate-glitch' : ''}`}>
                        <TypewriterText text="AGUARDANDO CONEXÃƒÆ’O DE WALLET" glitched={severeGlitchMode || textGlitchEffect} applyGlitch={applyTextGlitch} />
                      </span>
                      <div className="mt-4 w-12 h-12 border-4 border-[#65ff63] border-t-transparent rounded-full animate-spin mx-auto"></div>
                    </div>
                  ) : burnedDisplayPhase === 'gone' ? (
                    <div className="text-[#65ff63] text-center p-4 font-mono text-xs flex flex-col items-center justify-center">
                      <span className={`${severeGlitchMode ? 'animate-glitch-severe animate-rgb-split' : textGlitchEffect ? 'animate-glitch' : ''}`}>
                        <TypewriterText text="ITEM QUEIMADO" glitched={severeGlitchMode || textGlitchEffect} applyGlitch={applyTextGlitch} />
                      </span>
                      <p className="mt-2 text-[#2a5f2a]">AGUARDANDO RESGATE</p>
                    </div>
                  ) : selectedBurnToken ? (
                    <div className={`w-full max-w-[70%] aspect-square mx-auto relative flex-shrink-0 ${displayShake ? 'animate-shake' : ''} ${displayOffset ? 'animate-offset' : ''} ${severeGlitchMode ? 'animate-distortion-wave' : ''} ${burnedDisplayPhase === 'fragmenting' ? 'animate-fragment-out' : ''}`}>
                      <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
                        <div className={`relative w-full h-full ${severeGlitchMode ? 'animate-glitch' : ''}`}>
                          <Image 
                            src={selectedBurnToken.image}
                            alt={`NFT #${selectedBurnToken.id}`}
                            fill
                            sizes="200px"
                            className={`rounded object-contain mix-blend-screen ${severeGlitchMode ? 'animate-screen-glitch' : ''}`}
                          />
                          {/* Overlay verde para efeito de terminal */}
                          <div className="absolute inset-0 bg-[#65ff63] opacity-30 mix-blend-color"></div>
                          <div className="absolute inset-0 bg-[linear-gradient(rgba(0,20,0,0.1)_1px,transparent_1px)] bg-[length:2px_2px]"></div>
                          
                          {/* Defragmentation particles */}
                          {burnedDisplayPhase === 'fragmenting' && (
                            <>
                              {[...Array(12)].map((_, i) => {
                                const angle = (i / 12) * 2 * Math.PI;
                                const px = `${Math.cos(angle) * 120}px`;
                                const py = `${Math.sin(angle) * 120}px`;
                                return (
                                  <div
                                    key={i}
                                    className="absolute w-3 h-3 rounded-sm bg-[#65ff63] opacity-80 mix-blend-screen"
                                    style={{
                                      left: '50%', top: '50%', marginLeft: -6, marginTop: -6,
                                      animation: 'particleFly 1.5s ease-out forwards',
                                      ['--px' as string]: px,
                                      ['--py' as string]: py,
                                      animationDelay: `${i * 0.05}s`,
                                    }}
                                  />
                                );
                              })}
                            </>
                          )}
                          
                          {/* Additional glitch effects for the image */}
                          {severeGlitchMode && (
                            <>
                              <div className="absolute inset-0 bg-[#ff0000] opacity-5 mix-blend-overlay"></div>
                              <div className="absolute inset-0 left-[2px] bg-[#00ff00] opacity-5 mix-blend-overlay"></div>
                              <div className="absolute inset-0 left-[-2px] bg-[#0000ff] opacity-5 mix-blend-overlay"></div>
                              <div className="absolute inset-0 left-0 top-[25%] h-[3px] w-full bg-[#65ff63] bg-opacity-20 animate-glitchLine"></div>
                              <div className="absolute inset-0 left-0 top-[75%] h-[2px] w-full bg-[#ff2222] bg-opacity-20 animate-glitchLine"></div>
                              <div className="absolute inset-0 top-0 left-[20%] h-full w-[1px] bg-[#ffffff] bg-opacity-30 animate-glitchVertical"></div>
                            </>
                          )}
                        </div>
                      </div>
                      {burnedDisplayPhase !== 'fragmenting' && (
                        <div className="absolute bottom-[-20px] left-0 w-full text-center">
                          <p className={`text-[#65ff63] font-mono text-xs ${severeGlitchMode ? 'animate-glitch-severe animate-rgb-split' : textGlitchEffect ? 'animate-glitch' : ''}`}>
                            <TypewriterText 
                              text={`TOKEN #${selectedBurnToken.id}`}
                              glitched={severeGlitchMode || textGlitchEffect}
                              applyGlitch={applyTextGlitch}
                              speed="fast"
                            />
                          </p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-[#65ff63] text-center p-4 font-mono text-xs">
                      <span className={`${severeGlitchMode ? 'animate-glitch-severe animate-rgb-split' : textGlitchEffect ? 'animate-glitch' : ''}`}>
                        <TypewriterText 
                          text="SELECIONE UM TOKEN NO MENU ACIMA"
                          glitched={severeGlitchMode || textGlitchEffect}
                          applyGlitch={applyTextGlitch}
                        />
                      </span>
                    </div>
                  )}
                </div>
              </div>
              
              {/* Reflection effect */}
              {systemPowered && burnDisplayBooted && (
                <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-white opacity-5 pointer-events-none"></div>
              )}
            </div>
            
            {/* Burn button on centre terminal Ã¢â‚¬â€ same style and size as first panel */}
            <div className="flex flex-col items-center w-full mt-2 flex-shrink-0">
              <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center">
                <div className="absolute inset-0 rounded-full bg-gradient-to-b from-zinc-400 to-zinc-700 z-10"></div>
                <motion.button
                  type="button"
                  className={`absolute inset-2 rounded-full flex items-center justify-center focus:outline-none z-20
                    ${systemPowered && (isCampaignMode || simulationScheme || isConnected) && selectedBurnToken ? 'bg-red-500' : 'bg-red-800'}`}
                  onClick={startProcess}
                  whileTap={systemPowered && (isCampaignMode || simulationScheme || isConnected) && selectedBurnToken ? { scale: 0.92 } : {}}
                  transition={{ type: 'spring', stiffness: 500, damping: 15 }}
                  disabled={!systemPowered || (!isCampaignMode && !simulationScheme && !isConnected) || !selectedBurnToken}
                >
                  <div className="absolute top-1/4 left-1/4 w-1/4 h-1/4 bg-white opacity-20 rounded-full"></div>
                  <svg className="w-8 h-8 text-white opacity-90" viewBox="0 0 612 612" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <defs>
                      <linearGradient id="flameGradientCenter" x1="0%" y1="100%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#FF4500" />
                        <stop offset="100%" stopColor="#FFA500" />
                      </linearGradient>
                    </defs>
                    <path d="M216.02,611.195c5.978,3.178,12.284-3.704,8.624-9.4c-19.866-30.919-38.678-82.947-8.706-149.952c49.982-111.737,80.396-169.609,80.396-169.609s16.177,67.536,60.029,127.585c42.205,57.793,65.306,130.478,28.064,191.029c-3.495,5.683,2.668,12.388,8.607,9.349c46.1-23.582,97.806-70.885,103.64-165.017c2.151-28.764-1.075-69.034-17.206-119.851c-20.741-64.406-46.239-94.459-60.992-107.365c-4.413-3.861-11.276-0.439-10.914,5.413c4.299,69.494-21.845,87.129-36.726,47.386c-5.943-15.874-9.409-43.33-9.409-76.766c0-55.665-16.15-112.967-51.755-159.531c-9.259-12.109-20.093-23.424-32.523-33.073c-4.5-3.494-11.023,0.018-10.611,5.7c2.734,37.736,0.257,145.885-94.624,275.089c-86.029,119.851-52.693,211.896-40.864,236.826C153.666,566.767,185.212,594.814,216.02,611.195z" fill="url(#flameGradientCenter)" transform="scale(0.8) translate(60, 0)" />
                  </svg>
                </motion.button>
              </div>
              <div className="flex justify-center w-full mt-2 text-xs text-zinc-400">
                <div className="flex flex-col items-center w-20">
                  <span className="mt-1">QUEIMAR</span>
                </div>
              </div>
            </div>
            
            {/* Cable connection port */}
            <div className="absolute left-[-8px] top-1/2 transform -translate-y-1/2 w-6 h-10 bg-zinc-700 border-2 border-zinc-600 rounded-l flex items-center justify-center">
              <div className="w-4 h-4 bg-yellow-500 rounded-full animate-pulse opacity-60"></div>
            </div>
          </div>
          
          {/* Painel direito: REDEEM TOKEN */}
          <div className="h-[90%] aspect-[16/16] min-w-0 bg-zinc-800 rounded-lg border-2 border-zinc-600 p-2 sm:p-3 relative z-10 transform -skew-x-0 shadow-xl flex flex-col">
            <div className="absolute top-3 left-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500"></div>
            <div className="absolute top-3 right-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500"></div>
            <div className="absolute bottom-3 left-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500"></div>
            <div className="absolute bottom-3 right-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500"></div>
            
            {/* Display digital estilo LCD verde para o NFT de redeem */}
            <div className={`w-full border-2 border-zinc-800 rounded-lg p-0 font-mono min-h-0 flex-1 flex flex-col relative overflow-hidden ${
              systemPowered && redeemDisplayBooted ? 'shadow-[0_0_10px_3px_rgba(0,255,0,0.15)]' : ''
            }`}>
              {/* Estrutura do LCD - fundo verde escuro mesmo quando desligado */}
              <div className="absolute inset-0 bg-[#0a290a] pointer-events-none"></div>
              
              {systemPowered && (
                <>
                  <div className="absolute inset-0 bg-[#126d12] box-border border border-[#1a8f1a] pointer-events-none"></div>
                  
                  {/* LCD texture effect */}
                  <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,50,0,0.1)_1px,transparent_1px)] bg-[length:3px_3px] pointer-events-none"></div>
                  <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(0,50,0,0.1)_1px,transparent_1px)] bg-[length:3px_3px] pointer-events-none"></div>
                  
                  {/* Scan line effect */}
                  <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(0,0,0,0.07)_1px,transparent_1px)] bg-[length:100%_3px] pointer-events-none"></div>
                  
                  {/* Adicionando o efeito de scanline a todos os displays */}
                  <div className="scanline-effect"></div>
                  
                  {/* Glitch effect for severe mode */}
                  {severeGlitchMode && (
                    <>
                      <div className="absolute inset-0 bg-[#65ff63] opacity-5 mix-blend-screen"></div>
                      <div className="absolute h-[1px] w-full bg-white opacity-40 top-[23%] left-0 animate-pulse"></div>
                      <div className="absolute h-[1px] w-full bg-white opacity-30 top-[67%] left-0 animate-pulse" style={{ animationDelay: '0.7s' }}></div>
                    </>
                  )}
                  
                  {/* Flicker effect for severe mode */}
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
                  <span className={`font-bold tracking-widest ${!systemPowered ? 'opacity-0' : ''} ${severeGlitchMode ? 'animate-glitch-severe' : textGlitchEffect ? 'animate-glitch' : ''}`}>
                    {systemPowered && redeemDisplayBooted ? (
                      <TypewriterText 
                        text="REDEEM_TOKEN" 
                        glitched={severeGlitchMode || textGlitchEffect} 
                        applyGlitch={applyTextGlitch} 
                        speed="fast" 
                      />
                    ) : (
                      <></>
                    )}
                  </span>
                  <span className={`h-2 w-2 rounded-full ${systemPowered ? 'bg-green-400 animate-pulse' : 'bg-red-500'} ${severeGlitchMode ? 'animate-pulse' : ''}`}></span>
                </div>
              </div>

              {/* Display status Ã¢â‚¬â€ only visible after init */}
              {systemPowered && redeemDisplayBooted && (
                <div className="px-3 py-2 border-b border-zinc-800 bg-[#0a330a] z-10 flex-shrink-0">
                  <div className={`${severeGlitchMode ? 'animate-screen-glitch glitch-effect-container' : ''} ${displayShake ? 'animate-shake' : ''} ${displayOffset ? 'animate-offset' : ''}`}>
                    <p className={`font-mono text-xs ${systemPowered ? 'text-[#65ff63]' : 'text-[#2a5f2a]'} ${severeGlitchMode ? 'animate-glitch-severe animate-rgb-split' : textGlitchEffect ? 'animate-glitch' : ''}`}>
                      {(isCampaignMode || simulationScheme || isConnected) ? 
                        <TypewriterText 
                          text="STATUS: PRONTO PARA RECEBER" 
                          glitched={severeGlitchMode || textGlitchEffect} 
                          applyGlitch={applyTextGlitch}
                          speed="normal"
                        /> : 
                        <TypewriterText 
                          text="STATUS: AGUARDANDO CONEXÃƒÆ’O" 
                          glitched={severeGlitchMode || textGlitchEffect} 
                          applyGlitch={applyTextGlitch}
                          speed="normal"
                        />
                      }
                    </p>
                  </div>
                </div>
              )}

              {/* Redeem display content */}
              <div className={`flex-grow flex flex-col items-center justify-center p-3 relative z-10 ${systemPowered && redeemDisplayBooted ? 'bg-[#126d12]' : 'bg-[#0a290a]'}`}>
                <div className={`${severeGlitchMode ? 'animate-screen-glitch glitch-effect-container' : ''}`}>
                  {!systemPowered ? (
                    <div className="text-[#0a290a]">DESLIGADO</div>
                  ) : !redeemDisplayBooted ? (
                    <div className="text-[#65ff63] text-center p-4 font-mono text-xs flex flex-col items-center justify-center animate-fadeIn">
                      <div className={`mb-4 ${severeGlitchMode ? 'animate-glitch-severe animate-rgb-split' : textGlitchEffect ? 'animate-glitch' : ''}`}>
                        <TypewriterText text="INICIALIZANDO MÃƒâ€œDULO REDEEM..." glitched={severeGlitchMode || textGlitchEffect} applyGlitch={applyTextGlitch} />
                      </div>
                      <div className="w-16 h-16 border-4 border-[#65ff63] border-t-transparent rounded-full animate-spin"></div>
                    </div>
                  ) : !isCampaignMode && !simulationScheme && !isConnected ? (
                    <div className="text-[#65ff63] text-center font-mono text-xs">
                      <span className={`${severeGlitchMode ? 'animate-glitch-severe animate-rgb-split' : textGlitchEffect ? 'animate-glitch' : ''}`}>
                        <TypewriterText text="AGUARDANDO CONEXÃƒÆ’O DE WALLET" glitched={severeGlitchMode || textGlitchEffect} applyGlitch={applyTextGlitch} />
                      </span>
                      <div className="mt-4 w-12 h-12 border-4 border-[#65ff63] border-t-transparent rounded-full animate-spin mx-auto"></div>
                    </div>
                  ) : !selectedBurnToken && !(isCampaignMode && hasRedeemCredits) ? (
                    <div className="text-[#65ff63] text-center p-4 font-mono text-xs">
                      <TypewriterText text="SELECIONE UM TOKEN NO PAINEL DE BURN" glitched={severeGlitchMode || textGlitchEffect} applyGlitch={applyTextGlitch} />
                    </div>
                  ) : effectiveRedeemTokens.length > 0 ? (
                    <div className={`w-full h-full flex flex-col items-center justify-center animate-fadeIn ${displayShake ? 'animate-shake' : ''} ${displayOffset ? 'animate-offset' : ''} ${severeGlitchMode ? 'animate-distortion-wave' : ''}`}>
                      <p className={`text-[#65ff63] text-xs mb-1 font-mono ${severeGlitchMode ? 'animate-glitch-severe animate-rgb-split' : textGlitchEffect ? 'animate-glitch' : ''}`}>
                        <TypewriterText 
                          text="TOKEN DISPONÃƒÂVEL PARA RESGATE:"
                          glitched={severeGlitchMode || textGlitchEffect}
                          applyGlitch={applyTextGlitch}
                          speed="normal"
                        />
                      </p>
                      {isCampaignMode && campaign && campaign.redeemCredits > 0 && (
                        <p className="text-[#65ff63] text-xs mb-4 font-mono">
                          {campaign.redeemCredits} crÃƒÂ©dito(s) Ã¢â‚¬â€ Pronto para resgatar
                        </p>
                      )}
                      {(!isCampaignMode || !campaign || campaign.redeemCredits === 0) && <div className="mb-4" />}
                      
                      <div className={`relative w-full max-w-[70%] aspect-square mx-auto flex-shrink-0 ${severeGlitchMode ? 'animate-glitch' : ''}`}>
                        <Image 
                          src={effectiveRedeemTokens[0].image}
                          alt={`NFT #${effectiveRedeemTokens[0].id}`}
                          fill
                          sizes="200px"
                          className={`rounded object-contain mix-blend-screen ${severeGlitchMode ? 'animate-screen-glitch' : ''}`}
                        />
                        {/* Overlay verde para efeito de terminal */}
                        <div className="absolute inset-0 bg-[#65ff63] opacity-30 mix-blend-color"></div>
                        <div className="absolute inset-0 bg-[linear-gradient(rgba(0,20,0,0.1)_1px,transparent_1px)] bg-[length:2px_2px]"></div>
                        
                        {/* Additional glitch effects for the image */}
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
                  ) : (
                    <div className="text-[#65ff63] text-center p-4 font-mono text-xs">
                      <span className={`${severeGlitchMode ? 'animate-glitch-severe animate-rgb-split' : textGlitchEffect ? 'animate-glitch' : ''}`}>
                        <TypewriterText 
                          text="NENHUM TOKEN DISPONÃƒÂVEL PARA RESGATE"
                          glitched={severeGlitchMode || textGlitchEffect}
                          applyGlitch={applyTextGlitch}
                        />
                      </span>
                    </div>
                  )}
                </div>
              </div>
              
              {/* Reflection effect */}
              {systemPowered && redeemDisplayBooted && (
                <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-white opacity-5 pointer-events-none"></div>
              )}
            </div>
            
            {/* Redeem button on right terminal Ã¢â‚¬â€ same style and size as first panel */}
            <div className="flex flex-col items-center w-full mt-2 flex-shrink-0">
              <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center">
                <div className="absolute inset-0 rounded-full bg-gradient-to-b from-zinc-400 to-zinc-700 z-10"></div>
                <motion.button
                  type="button"
                  className={`absolute inset-2 rounded-full flex items-center justify-center focus:outline-none z-20
                    ${canRedeem ? 'bg-green-500' : 'bg-green-800'}`}
                  onClick={doRedeem}
                  whileTap={canRedeem ? { scale: 0.92 } : {}}
                  transition={{ type: 'spring', stiffness: 500, damping: 15 }}
                  disabled={!canRedeem || redeemStatus === 'redeeming'}
                >
                  <div className="absolute top-1/4 left-1/4 w-1/4 h-1/4 bg-white opacity-20 rounded-full"></div>
                  {/* ÃƒÂcone presente/resgatar */}
                  <svg className="w-8 h-8 text-white opacity-90" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" />
                  </svg>
                </motion.button>
              </div>
              <div className="flex justify-center w-full mt-2 text-xs text-zinc-400">
                <div className="flex flex-col items-center w-20">
                  <span className="mt-1">RESGATAR</span>
                </div>
              </div>
            </div>
            
            {/* Cable connection port */}
            <div className="absolute left-[-8px] top-1/2 transform -translate-y-1/2 w-6 h-10 bg-zinc-700 border-2 border-zinc-600 rounded-l flex items-center justify-center">
              <div className="w-4 h-4 bg-yellow-500 rounded-full animate-pulse opacity-60"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
} 
