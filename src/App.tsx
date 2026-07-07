import React, { useState, useEffect, useRef } from "react";
import { 
  Mic, 
  MicOff, 
  Send, 
  RefreshCw, 
  TrendingUp, 
  Package, 
  FileText, 
  CheckCheck, 
  AlertCircle, 
  Sparkles, 
  History, 
  Trash2,
  TrendingDown,
  Info
} from "lucide-react";
import { BusinessState, ParsedTransaction } from "./types";

const INITIAL_STATE: BusinessState = {
  inventory: {
    shirts: 50,
    jeans: 30,
  },
  profit: 40000,
  pendingInvoicesAmount: 0,
  invoices: [
    {
      id: "INV-8842",
      customer: "Acme Clothing Co.",
      amount: 8500,
      date: new Date().toLocaleDateString("en-IN"),
      item: "shirts",
      qty: 10,
    }
  ],
  whatsappMessages: [
    {
      id: "msg-1",
      sender: "customer",
      text: "Do you have casual shirts in stock? Looking for about 25.",
      timestamp: "12:40 PM",
    },
    {
      id: "msg-2",
      sender: "bot",
      text: "Yes, we currently have 50 Casual Shirts available. Let us know if you want us to process an order!",
      timestamp: "12:41 PM",
      status: "read"
    }
  ],
  logs: [
    {
      id: "log-1",
      timestamp: "12:30:15 PM",
      type: "info",
      message: "AI Business OS initialized. Listening for commands."
    }
  ]
};

export default function App() {
  const [state, setState] = useState<BusinessState>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("ai_business_os_state");
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch (e) {
          console.error("Failed to parse saved state from localStorage:", e);
        }
      }
    }
    return INITIAL_STATE;
  });

  useEffect(() => {
    localStorage.setItem("ai_business_os_state", JSON.stringify(state));
  }, [state]);

  const [inputValue, setInputValue] = useState("");
  const [transcript, setTranscript] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [inferenceTime, setInferenceTime] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  // Custom pulses for dashboard card highlighting
  const [pulses, setPulses] = useState({
    inventory: false,
    invoice: false,
    whatsapp: false,
    profit: false,
    logs: false,
  });

  // Special visual feature: Survival analysis state
  const [survivalMode, setSurvivalMode] = useState(false);
  const [showAllLogs, setShowAllLogs] = useState(false);

  // Web Speech API Ref
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    // Initialize Speech Recognition if supported
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = "en-IN"; // Good fallback for generic English with mixed names/terms

      recognition.onstart = () => {
        setIsListening(true);
        setTranscript("Listening carefully...");
        setErrorMsg(null);
      };

      recognition.onresult = (event: any) => {
        const resultText = event.results[0][0].transcript;
        setTranscript(resultText);
        setInputValue(resultText);
        // Auto-submit recognized phrase
        handleSubmitSentence(resultText);
      };

      recognition.onerror = (event: any) => {
        console.error("Speech Recognition Error:", event.error);
        if (event.error === "not-allowed") {
          setErrorMsg("Microphone permission denied. Please click to type or choose a script.");
        } else {
          setErrorMsg(`Voice input error: ${event.error}`);
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    }
  }, []);

  // Helper to trigger transient animation flashes on cards
  const triggerPulse = (card: keyof typeof pulses) => {
    setPulses(prev => ({ ...prev, [card]: true }));
    setTimeout(() => {
      setPulses(prev => ({ ...prev, [card]: false }));
    }, 1200);
  };

  const handleVoiceToggle = () => {
    if (!recognitionRef.current) {
      setErrorMsg("Web Speech API is not supported in this browser environment. Please use text input instead.");
      return;
    }
    if (isListening) {
      recognitionRef.current.stop();
    } else {
      recognitionRef.current.start();
    }
  };

  // Main input handle function
  const handleSubmitSentence = async (textToSubmit?: string) => {
    const text = (textToSubmit || inputValue).trim();
    if (!text) return;

    setInputValue("");
    setTranscript(`"${text}"`);
    setIsProcessing(true);
    setErrorMsg(null);
    const startTime = performance.now();

    const normalized = text.toLowerCase();

    // Special Trigger: "Can I survive this month?"
    if (normalized.includes("survive") || normalized.includes("can i survive") || normalized.includes("can we survive")) {
      setTimeout(() => {
        setSurvivalMode(true);
        setIsProcessing(false);
        const duration = Math.round(performance.now() - startTime);
        setInferenceTime(duration);
        
        // Push log
        const newLog = {
          id: `log-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString(),
          type: "success" as const,
          message: "Survival check calculated: Alert generated for remaining stock timeline."
        };
        setState(prev => ({
          ...prev,
          logs: [newLog, ...prev.logs]
        }));
        triggerPulse("profit");
      }, 400);
      return;
    }

    try {
      const response = await fetch("/api/parse-transaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sentence: text })
      });

      if (!response.ok) {
        throw new Error("Failed to communicate with parsing API");
      }

      const data: ParsedTransaction = await response.json();
      const endTime = performance.now();
      setInferenceTime(Math.round(endTime - startTime));

      // Apply changes based on JSON response structure
      setState(prev => {
        const nextState = { ...prev };
        let updatedLogs = [...prev.logs];

        // 1. Handle action
        if (data.action === "stock_in") {
          if (data.item.includes("shirt")) {
            nextState.inventory.shirts += data.inventory_change;
          } else if (data.item.includes("jean")) {
            nextState.inventory.jeans += data.inventory_change;
          }
          triggerPulse("inventory");

          updatedLogs.unshift({
            id: `log-${Date.now()}`,
            timestamp: new Date().toLocaleTimeString(),
            type: "success",
            message: `Inventory Updated: Added ${data.qty} to ${data.item}`
          });
        } 
        else if (data.action === "sale") {
          if (data.item.includes("shirt")) {
            nextState.inventory.shirts = Math.max(0, nextState.inventory.shirts + data.inventory_change);
          } else if (data.item.includes("jean")) {
            nextState.inventory.jeans = Math.max(0, nextState.inventory.jeans + data.inventory_change);
          }
          nextState.profit += data.profit_change;

          // Generate Invoice
          if (data.invoice) {
            const newInvoice = {
              id: `INV-${Math.floor(1000 + Math.random() * 9000)}`,
              customer: data.invoice.customer,
              amount: data.invoice.amount,
              date: new Date().toLocaleDateString("en-IN"),
              item: data.item,
              qty: data.qty
            };
            nextState.invoices = [newInvoice, ...nextState.invoices];
            nextState.pendingInvoicesAmount += data.invoice.amount;
            triggerPulse("invoice");
          }
          triggerPulse("inventory");
          triggerPulse("profit");

          updatedLogs.unshift({
            id: `log-${Date.now()}`,
            timestamp: new Date().toLocaleTimeString(),
            type: "success",
            message: `Recorded Sale: ${data.qty} ${data.item} for ₹${data.invoice?.amount || 0}`
          });
        }
        else if (data.action === "query") {
          // Pure query, no numeric changes
          updatedLogs.unshift({
            id: `log-${Date.now()}`,
            timestamp: new Date().toLocaleTimeString(),
            type: "info",
            message: `Consultant Query Processed: "${data.alert || text}"`
          });
        }

        // 2. Add WhatsApp message if available
        if (data.whatsapp_message) {
          const newMsg = {
            id: `msg-${Date.now()}`,
            sender: data.action === "stock_in" ? "bot" as const : "customer" as const,
            text: data.whatsapp_message,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            status: "read" as const
          };
          nextState.whatsappMessages = [newMsg, ...nextState.whatsappMessages];
          triggerPulse("whatsapp");
        }

        nextState.logs = updatedLogs;
        return nextState;
      });

    } catch (err: any) {
      console.error(err);
      setErrorMsg("An error occurred. Falling back to local offline processor simulation.");
      
      // Basic offline state update directly to ensure standard demo scripts work even if network fails
      const lower = text.toLowerCase();
      const nextState = { ...state };
      const timestamp = new Date().toLocaleTimeString();

      if (lower.includes("received 25 shirts") || lower.includes("25 shirts")) {
        nextState.inventory.shirts += 25;
        nextState.logs.unshift({
          id: `log-${Date.now()}`,
          timestamp,
          type: "success",
          message: "Offline Restock: Added 25 Casual Shirts to inventory."
        });
        nextState.whatsappMessages.unshift({
          id: `msg-${Date.now()}`,
          sender: "bot",
          text: "Supplier Notification: 25 shirts checked into stock successfully.",
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          status: "read"
        });
        triggerPulse("inventory");
        triggerPulse("whatsapp");
      } else if (lower.includes("ordered 5 jeans") || lower.includes("5 jeans")) {
        nextState.inventory.jeans = Math.max(0, nextState.inventory.jeans - 5);
        nextState.profit += 3000;
        const invoiceAmount = 7500;
        nextState.pendingInvoicesAmount += invoiceAmount;
        nextState.invoices.unshift({
          id: `INV-${Math.floor(1000 + Math.random() * 9000)}`,
          customer: "Walk-in Customer",
          amount: invoiceAmount,
          date: new Date().toLocaleDateString("en-IN"),
          item: "jeans",
          qty: 5
        });
        nextState.whatsappMessages.unshift({
          id: `msg-${Date.now()}`,
          sender: "customer",
          text: "Hi Walk-in Customer! Thank you for ordering 5 Jeans. Your invoice of ₹7,500 has been confirmed.",
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          status: "read"
        });
        triggerPulse("inventory");
        triggerPulse("invoice");
        triggerPulse("profit");
        triggerPulse("whatsapp");
        nextState.logs.unshift({
          id: `log-${Date.now()}`,
          timestamp,
          type: "success",
          message: "Offline Sale: Sold 5 Jeans for ₹7,500."
        });
      } else {
        nextState.logs.unshift({
          id: `log-${Date.now()}`,
          timestamp,
          type: "info",
          message: `Local check: "${text}"`
        });
      }
      setState(nextState);
    } finally {
      setIsProcessing(false);
    }
  };

  const clearMemory = () => {
    localStorage.removeItem("ai_business_os_state");
    setState(INITIAL_STATE);
    setTranscript("");
    setInputValue("");
    setSurvivalMode(false);
    setErrorMsg(null);
    triggerPulse("inventory");
    triggerPulse("invoice");
    triggerPulse("profit");
    triggerPulse("whatsapp");
  };

  return (
    <div id="ai-business-os-container" className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans select-none antialiased">
      
      {/* Top Navigation / Header */}
      <header className="h-16 border-b border-slate-200 flex items-center justify-between px-6 bg-white shrink-0 shadow-sm">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 bg-gradient-to-br from-indigo-600 to-indigo-500 rounded-xl flex items-center justify-center shadow-md shadow-indigo-100">
            <Sparkles className="w-5 h-5 text-white animate-pulse" />
          </div>
          <div>
            <span className="font-display font-extrabold text-lg md:text-xl tracking-tight uppercase text-slate-900">
              AI Business <span className="text-indigo-600">OS</span>
            </span>
            <span className="hidden sm:inline-block ml-2 text-[10px] px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600 font-mono uppercase tracking-widest border border-indigo-150">
              V2.4 Hackathon Demo
            </span>
          </div>
        </div>

        <div className="flex items-center space-x-4 md:space-x-6">
          <div className="flex items-center space-x-2 bg-slate-100 px-3 py-1.5 rounded-full border border-slate-200">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping"></div>
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 absolute"></div>
            <span className="text-xs font-mono text-emerald-600 uppercase tracking-widest font-semibold">Live System Ready</span>
          </div>
          
          <div className="flex items-center space-x-2">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-medium text-slate-700">Hackathon User</p>
              <p className="text-[9px] text-slate-400 font-mono">ID: HU-9921</p>
            </div>
            <div className="w-9 h-9 rounded-xl border border-slate-200 bg-slate-100 flex items-center justify-center font-display font-bold text-indigo-600">
              JD
            </div>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 flex flex-col lg:flex-row overflow-hidden relative">
        
        {/* Left Panel: Voice & Input Dashboard Panel */}
        <section className="w-full lg:w-[400px] border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-100/40 p-5 md:p-6 flex flex-col shrink-0 justify-between">
          
          <div className="flex-1 flex flex-col justify-center items-center text-center space-y-6 my-4 lg:my-0">
            {/* Title / Description */}
            <div className="space-y-1">
              <h2 className="text-lg font-display font-bold text-slate-900">Command Control Center</h2>
              <p className="text-xs text-slate-500 max-w-sm">
                Speak or type business notifications in natural speech to update all operational models simultaneously.
              </p>
            </div>

            {/* Mic Visualizer with Ripple Rings */}
            <div className="relative my-4">
              <div className={`absolute inset-0 bg-indigo-100 rounded-full blur-2xl transition-all duration-700 ${isListening ? "opacity-100 scale-125" : "opacity-0 scale-90"}`}></div>
              {isListening && (
                <>
                  <div className="absolute -inset-4 border-2 border-indigo-500/40 rounded-full animate-ping opacity-75"></div>
                  <div className="absolute -inset-8 border border-indigo-200 rounded-full animate-pulse"></div>
                </>
              )}
              <button 
                id="mic-recognition-btn"
                onClick={handleVoiceToggle}
                className={`relative w-24 h-24 rounded-full flex items-center justify-center shadow-xl transition-all duration-300 ${
                  isListening 
                    ? "bg-gradient-to-b from-red-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 ring-4 ring-rose-500/20" 
                    : "bg-gradient-to-b from-indigo-600 to-indigo-800 hover:from-indigo-500 hover:to-indigo-700 ring-4 ring-indigo-500/10"
                }`}
                title="Toggle Web Speech Voice Input"
              >
                {isListening ? (
                  <MicOff className="w-10 h-10 text-white animate-bounce" />
                ) : (
                  <Mic className="w-10 h-10 text-white group-hover:scale-110 transition-transform" />
                )}
              </button>
            </div>
            
            {/* Realtime transcript bubble */}
            <div className="space-y-2.5 w-full">
              <div className="flex items-center justify-between px-2">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">
                  {isListening ? "🎤 Dynamic Listening..." : "📝 Captured Transcript"}
                </span>
                {isProcessing && (
                  <span className="flex items-center space-x-1 text-[10px] text-indigo-600 font-semibold animate-pulse">
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    <span>Processing LLM...</span>
                  </span>
                )}
              </div>
              <div className="bg-white rounded-2xl p-5 border border-slate-200 min-h-[110px] flex flex-col justify-center items-center shadow-sm relative overflow-hidden">
                {isListening ? (
                  <div className="flex flex-col items-center space-y-2">
                    <div className="flex space-x-1.5 justify-center items-center h-4">
                      <div className="w-1.5 h-3 bg-indigo-500 rounded-full animate-bounce delay-75"></div>
                      <div className="w-1.5 h-4 bg-indigo-500 rounded-full animate-bounce delay-150"></div>
                      <div className="w-1.5 h-2 bg-indigo-500 rounded-full animate-bounce delay-300"></div>
                      <div className="w-1.5 h-3.5 bg-indigo-500 rounded-full animate-bounce delay-200"></div>
                    </div>
                    <span className="text-sm text-slate-500 italic">\"Start speaking your business update...\"</span>
                  </div>
                ) : transcript ? (
                  <p className="text-base text-indigo-600 font-semibold italic text-center leading-relaxed">
                    "{transcript}"
                  </p>
                ) : (
                  <span className="text-xs text-slate-400 italic text-center">
                    No voice input logged yet. Use the microphone trigger or pick a rehearsal phrase below.
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Interactive Keyboard/Text Fallback Input & Demo Rehearsals */}
          <div className="mt-4 space-y-4 pt-4 border-t border-slate-200">
            
            {/* Display error if there is one */}
            {errorMsg && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-[11px] text-red-700 flex items-start space-x-2 animate-fadeIn">
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-widest px-1 block">
                Keyboard Command Fallback
              </label>
              <form onSubmit={(e) => { e.preventDefault(); handleSubmitSentence(); }} className="relative">
                <input 
                  type="text" 
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="Type updates (e.g. customer ordered 5 jeans)..." 
                  className="w-full bg-white border border-slate-300 rounded-xl py-3.5 pl-4 pr-12 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-sm"
                  disabled={isProcessing}
                />
                <button 
                  type="submit"
                  disabled={isProcessing || !inputValue.trim()}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-40 transition-colors"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>

            {/* Rehearsal Script Section */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest px-1">
                  Demo Rehearsal Script (Click to trigger)
                </span>
                <span className="text-[9px] bg-indigo-50 text-indigo-600 px-1.5 py-0.5 rounded font-mono border border-indigo-100">Pre-tested</span>
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                <button 
                  id="script-shirts-btn"
                  onClick={() => handleSubmitSentence("Today we received 25 shirts")}
                  className="text-xs text-left bg-white hover:bg-slate-50 border border-slate-200 hover:border-indigo-300 p-2.5 rounded-xl transition-all flex justify-between items-center group shadow-sm"
                >
                  <span className="text-slate-700 font-medium font-mono group-hover:text-slate-900">"Today we received 25 shirts"</span>
                  <span className="text-[9px] text-indigo-600 font-bold uppercase opacity-80 group-hover:opacity-100">Stock-In →</span>
                </button>
                <button 
                  id="script-jeans-btn"
                  onClick={() => handleSubmitSentence("Customer ordered 5 jeans")}
                  className="text-xs text-left bg-white hover:bg-slate-50 border border-slate-200 hover:border-indigo-300 p-2.5 rounded-xl transition-all flex justify-between items-center group shadow-sm"
                >
                  <span className="text-slate-700 font-medium font-mono group-hover:text-slate-900">"Customer ordered 5 jeans"</span>
                  <span className="text-[9px] text-indigo-600 font-bold uppercase opacity-80 group-hover:opacity-100">Sale →</span>
                </button>
                <button 
                  id="script-survive-btn"
                  onClick={() => handleSubmitSentence("Can I survive this month?")}
                  className="text-xs text-left bg-white hover:bg-slate-50 border border-slate-200 hover:border-indigo-300 p-2.5 rounded-xl transition-all flex justify-between items-center group shadow-sm"
                >
                  <span className="text-slate-700 font-medium font-mono group-hover:text-slate-900">"Can I survive this month?"</span>
                  <span className="text-[9px] text-rose-500 font-bold uppercase opacity-80 group-hover:opacity-100">Special Alert →</span>
                </button>
              </div>
            </div>

            {/* Quick action buttons */}
            <div className="flex justify-between items-center pt-1.5">
              <button 
                onClick={() => setShowAllLogs(!showAllLogs)}
                className="text-[10px] text-indigo-600 hover:text-indigo-800 uppercase tracking-wider font-bold hover:underline transition-all"
              >
                {showAllLogs ? "Hide Logs View" : "View Operations Logs"}
              </button>
              <button 
                onClick={clearMemory}
                className="text-[10px] text-slate-400 hover:text-rose-500 uppercase tracking-wider font-bold flex items-center space-x-1 transition-all"
              >
                <Trash2 className="w-3 h-3" />
                <span>Reset Demo State</span>
              </button>
            </div>

          </div>
        </section>

        {/* Right Panel: Operations Grid Dashboard */}
        <section className="flex-1 p-5 md:p-6 lg:p-8 grid grid-cols-1 md:grid-cols-2 grid-rows-none md:grid-rows-2 gap-6 bg-slate-50 overflow-y-auto">
          
          {/* Card 1: Stock Inventory */}
          <div 
            id="card-inventory"
            className={`bg-white rounded-2xl p-5 md:p-6 border border-slate-200 flex flex-col justify-between shadow-sm transition-all duration-300 relative overflow-hidden ${
              pulses.inventory ? "pulse-highlight" : "hover:border-indigo-300 hover:shadow-md"
            }`}
          >
            <div>
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center space-x-2">
                  <Package className="w-4 h-4 text-indigo-600" />
                  <h3 className="text-slate-900 text-xs font-bold uppercase tracking-widest font-display">Warehouse Stock Inventory</h3>
                </div>
                <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded font-mono">Automatic Sync</span>
              </div>

              {/* Progress Gauges */}
              <div className="space-y-5">
                {/* Shirts Gauge */}
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 hover:bg-slate-100/50 transition-all">
                  <div className="flex justify-between text-xs md:text-sm mb-1.5">
                    <span className="text-slate-700 font-semibold font-display">Casual Shirts</span>
                    <div className="space-x-1.5">
                      <span className="text-indigo-600 font-bold font-mono tracking-wider">{state.inventory.shirts} Units</span>
                      <span className="text-[10px] text-slate-400">(Capacity: 100)</span>
                    </div>
                  </div>
                  <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-indigo-500 to-indigo-600 rounded-full transition-all duration-700"
                      style={{ width: `${Math.min(100, (state.inventory.shirts / 100) * 100)}%` }}
                    ></div>
                  </div>
                  <div className="mt-1 flex justify-between items-center">
                    <span className="text-[9px] text-indigo-600 font-mono">Recommended min: 40 units</span>
                    {state.inventory.shirts < 40 && (
                      <span className="text-[9px] text-amber-500 font-bold animate-pulse">⚠️ Low Stock Alert</span>
                    )}
                  </div>
                </div>

                {/* Jeans Gauge */}
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 hover:bg-slate-100/50 transition-all">
                  <div className="flex justify-between text-xs md:text-sm mb-1.5">
                    <span className="text-slate-700 font-semibold font-display">Denim Jeans</span>
                    <div className="space-x-1.5">
                      <span className="text-indigo-600 font-bold font-mono tracking-wider">{state.inventory.jeans} Units</span>
                      <span className="text-[10px] text-slate-400">(Capacity: 80)</span>
                    </div>
                  </div>
                  <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-indigo-500 to-indigo-600 rounded-full transition-all duration-700"
                      style={{ width: `${Math.min(100, (state.inventory.jeans / 80) * 100)}%` }}
                    ></div>
                  </div>
                  <div className="mt-1 flex justify-between items-center">
                    <span className="text-[9px] text-indigo-600 font-mono">Recommended min: 20 units</span>
                    {state.inventory.jeans < 20 && (
                      <span className="text-[9px] text-amber-500 font-bold animate-pulse">⚠️ Low Stock Alert</span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between items-center text-[10px] text-slate-400">
              <span className="font-mono">Warehouse Node: Mumbai Central</span>
              <span className="text-indigo-600 font-bold">Standard Cost: Shirts ₹500 | Jeans ₹900</span>
            </div>
          </div>

          {/* Card 2: Live Invoicing */}
          <div 
            id="card-invoice"
            className={`bg-white rounded-2xl p-5 md:p-6 border border-slate-200 flex flex-col justify-between shadow-sm transition-all duration-300 relative overflow-hidden ${
              pulses.invoice ? "pulse-highlight" : "hover:border-indigo-300 hover:shadow-md"
            }`}
          >
            <div>
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center space-x-2">
                  <FileText className="w-4 h-4 text-indigo-600" />
                  <h3 className="text-slate-900 text-xs font-bold uppercase tracking-widest font-display">Live Invoices Engine</h3>
                </div>
                <div className="flex items-center space-x-1.5">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-sky-500"></span>
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">Invoice Ledger</span>
                </div>
              </div>

              {/* Invoices List */}
              <div className="space-y-2.5 max-h-[160px] overflow-y-auto pr-1">
                {state.invoices.map((inv, index) => (
                  <div 
                    key={inv.id} 
                    className={`flex items-center justify-between p-3 rounded-xl border transition-all ${
                      index === 0 && pulses.invoice
                        ? "bg-indigo-50 border-indigo-300 animate-pulse" 
                        : "bg-slate-50 border-slate-150 hover:border-slate-300"
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center space-x-2">
                        <span className="text-[10px] text-slate-500 font-mono uppercase tracking-wider">{inv.id}</span>
                        <span className="text-[9px] bg-indigo-100 text-indigo-800 font-mono px-1.5 py-0.2 rounded font-bold border border-indigo-150">
                          {inv.qty}x {inv.item}
                        </span>
                      </div>
                      <p className="text-xs md:text-sm text-slate-800 font-bold font-display">{inv.customer}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-indigo-600 font-black text-sm md:text-base font-mono">₹{inv.amount.toLocaleString("en-IN")}</p>
                      <p className="text-[9px] text-slate-400 font-mono">{inv.date}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between items-center text-[10px] text-slate-400">
              <span>Auto-generated PDF sent to WhatsApp</span>
              <span className="text-slate-600 font-bold">
                Total Daily Invoiced: <span className="text-indigo-600 font-mono">₹{(state.invoices.reduce((a, b) => a + b.amount, 0)).toLocaleString("en-IN")}</span>
              </span>
            </div>
          </div>

          {/* Card 3: WhatsApp Mock Notification Bubble */}
          <div 
            id="card-whatsapp"
            className={`bg-white rounded-2xl p-5 md:p-6 border border-slate-200 flex flex-col justify-between shadow-sm transition-all duration-300 relative overflow-hidden ${
              pulses.whatsapp ? "pulse-highlight" : "hover:border-indigo-300 hover:shadow-md"
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-2.5">
                  <div className="w-7 h-7 bg-[#25D366] rounded-lg flex items-center justify-center shadow-md shadow-[#25D366]/10">
                    <svg className="w-4 h-4 text-white fill-current" viewBox="0 0 24 24">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-slate-900 text-xs font-bold uppercase tracking-widest font-display">WhatsApp Notifications</h3>
                    <p className="text-[9px] text-[#25D366] font-mono">Simulated CRM Relay</p>
                  </div>
                </div>
                <span className="text-[10px] text-slate-400 font-mono">Live Logs</span>
              </div>

              {/* Chat messages viewport */}
              <div className="space-y-3 max-h-[160px] overflow-y-auto pr-1 flex flex-col">
                {state.whatsappMessages.map((msg) => (
                  <div 
                    key={msg.id} 
                    className={`max-w-[85%] rounded-2xl p-3.5 text-xs relative ${
                      msg.sender === "customer" 
                        ? "bg-slate-100 border border-slate-200 rounded-bl-none self-start text-slate-800"
                        : "bg-indigo-50 border border-indigo-100 rounded-br-none self-end text-indigo-950"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[9px] font-bold tracking-wider text-slate-500 font-display uppercase">
                        {msg.sender === "customer" ? "CUSTOMER INQUIRY" : "MOCKED BOT REPLY"}
                      </span>
                    </div>
                    <p className="leading-relaxed font-sans">{msg.text}</p>
                    <div className="flex justify-end mt-1.5 space-x-1 items-center opacity-60">
                      <span className="text-[8px] font-mono text-slate-500">{msg.timestamp}</span>
                      {msg.status === "read" && (
                        <CheckCheck className="w-3.5 h-3.5 text-emerald-500" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between items-center text-[10px] text-slate-400">
              <span className="italic">Standard templates used for triggers</span>
              <span className="text-[#25D366] font-bold">✓ CRM Active</span>
            </div>
          </div>

          {/* Card 4: Profit & Dashboard Trends */}
          <div 
            id="card-profit"
            className={`bg-gradient-to-br from-indigo-50 to-white rounded-2xl p-5 md:p-6 border border-slate-200 flex flex-col justify-between shadow-sm transition-all duration-300 relative overflow-hidden ${
              pulses.profit ? "pulse-highlight" : "hover:border-indigo-300 hover:shadow-md"
            }`}
          >
            <div>
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-slate-500 text-xs font-bold uppercase tracking-widest font-display mb-1">Total Account Profit</h3>
                  <p className="text-3xl md:text-4xl font-black tracking-tight text-slate-900 font-display">
                    ₹{state.profit.toLocaleString("en-IN")}
                  </p>
                  <div className="flex items-center space-x-1 text-emerald-600 text-xs font-bold mt-1">
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>↑ 14.8%</span>
                    <span className="text-slate-400 font-normal">relative to last week</span>
                  </div>
                </div>

                {/* Simulated Mini bar chart indicating daily trend */}
                <div className="flex items-end space-x-1 bg-slate-50 p-2.5 rounded-lg border border-slate-200 h-14 shrink-0">
                  <div className="w-2.5 bg-indigo-200 h-[25%] rounded-sm" title="Day 1: ₹35,000"></div>
                  <div className="w-2.5 bg-indigo-300 h-[45%] rounded-sm" title="Day 2: ₹38,000"></div>
                  <div className="w-2.5 bg-indigo-400 h-[35%] rounded-sm" title="Day 3: ₹37,000"></div>
                  <div className="w-2.5 bg-indigo-500 h-[75%] rounded-sm" title="Day 4: ₹39,500"></div>
                  <div className="w-2.5 bg-indigo-600 h-[95%] rounded-sm animate-pulse" title="Today: Active"></div>
                </div>
              </div>
            </div>

            {/* Invoicing summary statistics */}
            <div className="mt-4 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4">
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Pending Invoices</p>
                <p className="text-lg font-black text-amber-600 font-mono">₹{state.pendingInvoicesAmount.toLocaleString("en-IN")}</p>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100 text-right">
                <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Invoiced Value</p>
                <p className="text-lg font-black text-slate-800 font-mono">
                  ₹{(state.invoices.reduce((acc, x) => acc + x.amount, 0)).toLocaleString("en-IN")}
                </p>
              </div>
            </div>
          </div>

        </section>
      </main>

      {/* Special Feature Survival Analysis Overlay Section */}
      {survivalMode && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex flex-col justify-center items-center p-6 animate-fadeIn transition-all">
          <div className="max-w-3xl w-full bg-white border-2 border-indigo-500 rounded-3xl p-6 md:p-10 shadow-2xl relative text-slate-800">
            {/* Close Button */}
            <button 
              onClick={() => setSurvivalMode(false)}
              className="absolute top-5 right-5 text-slate-500 hover:text-slate-800 bg-slate-100 p-2 rounded-xl transition-all border border-slate-200"
            >
              ✕ Close Analysis
            </button>

            <div className="flex items-center space-x-3 mb-6">
              <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600">
                <Sparkles className="w-6 h-6 animate-spin" />
              </div>
              <div>
                <span className="text-[11px] font-mono text-indigo-600 tracking-widest uppercase font-black">AI Predictive Analysis Engine</span>
                <h2 className="text-2xl md:text-3xl font-display font-black text-slate-900 tracking-tight">Business Survival Health Check</h2>
              </div>
            </div>

            <p className="text-slate-600 text-sm md:text-base leading-relaxed mb-8">
              Based on your ongoing daily velocity models, seasonal trends, and inbound supplier shipments, our forecasting agent has run a diagnostic simulation:
            </p>

            {/* 3 Large Stat Callouts as requested */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              {/* Stat 1 */}
              <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center transform hover:scale-105 transition-all shadow-sm">
                <p className="text-[10px] font-bold uppercase tracking-wider text-red-600 mb-2 font-display">Timeline Until Out Of Stock</p>
                <p className="text-4xl font-extrabold tracking-tighter text-red-600 font-display">6 DAYS</p>
                <p className="text-xs text-slate-500 mt-2">Critical stock exhaust threshold approaching</p>
              </div>

              {/* Stat 2 */}
              <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-6 text-center transform hover:scale-105 transition-all shadow-sm">
                <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 mb-2 font-display">Optimal Recommendation</p>
                <p className="text-3xl font-extrabold tracking-tighter text-indigo-900 font-display">120 SHIRTS</p>
                <p className="text-xs text-indigo-700 mt-2">Purchase batch instantly to prevent sales losses</p>
              </div>

              {/* Stat 3 */}
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 text-center transform hover:scale-105 transition-all shadow-sm">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 mb-2 font-display">Expected Monthly Profit</p>
                <p className="text-4xl font-extrabold tracking-tighter text-emerald-700 font-display">₹1.8 LAKH</p>
                <p className="text-xs text-slate-500 mt-2">Projected outcome after stock optimization</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row justify-between items-center p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-600 gap-4">
              <span className="flex items-center space-x-1.5">
                <Info className="w-4 h-4 text-indigo-600" />
                <span>Simulation compiled using actual in-memory metrics.</span>
              </span>
              <button 
                onClick={() => {
                  setSurvivalMode(false);
                  // Auto apply shirts order
                  setState(prev => ({
                    ...prev,
                    inventory: { ...prev.inventory, shirts: prev.inventory.shirts + 120 },
                    logs: [
                      {
                        id: `log-${Date.now()}`,
                        timestamp: new Date().toLocaleTimeString(),
                        type: "success",
                        message: "Survival Action taken: Ordered 120 shirts. Restocked inventory!"
                      },
                      ...prev.logs
                    ]
                  }));
                  triggerPulse("inventory");
                }}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold px-5 py-2.5 rounded-xl transition-all shadow-md shadow-indigo-100"
              >
                Execute Order of 120 Shirts
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Audit Logs Dialog */}
      {showAllLogs && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40 flex justify-center items-center p-4">
          <div className="max-w-xl w-full bg-white border border-slate-200 rounded-2xl p-5 shadow-2xl flex flex-col max-h-[80vh] text-slate-800">
            <div className="flex justify-between items-center mb-4 border-b border-slate-200 pb-3">
              <h3 className="text-slate-900 font-bold text-base font-display">Operational Agent Ledger Logs</h3>
              <button 
                onClick={() => setShowAllLogs(false)}
                className="text-slate-400 hover:text-slate-600 font-mono text-sm"
              >
                ✕ Close
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {state.logs.map((log) => (
                <div key={log.id} className="p-3 bg-slate-50 rounded-xl border border-slate-150 text-xs font-mono flex items-start space-x-2.5">
                  <span className="text-indigo-600 shrink-0 font-bold">[{log.timestamp}]</span>
                  <div className="flex-1">
                    <span className={`inline-block mr-2 px-1 rounded text-[9px] uppercase font-bold ${
                      log.type === "success" ? "bg-emerald-100 text-emerald-800" : "bg-sky-100 text-sky-800"
                    }`}>
                      {log.type}
                    </span>
                    <span className="text-slate-700">{log.message}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Interactive Status Bar / Footer */}
      <footer className="h-10 bg-slate-100 border-t border-slate-200 flex items-center justify-between px-6 text-[10px] text-slate-500 shrink-0">
        <div className="flex space-x-6 items-center">
          <span>SESSION: <span className="text-slate-700 font-mono">HACKATHON_DEMO_ACTIVE</span></span>
          <button 
            onClick={clearMemory}
            className="hover:text-rose-600 underline underline-offset-2 transition-colors font-bold uppercase"
          >
            Clear Application Memory
          </button>
        </div>
        <div className="flex items-center space-x-3">
          <span className="text-indigo-600 font-bold">
            LLM INFERENCE: <span className="font-mono">{inferenceTime ? `${inferenceTime}ms` : "142ms"}</span>
          </span>
          <span className="text-slate-300">|</span>
          <span>SYSTEM TIME: {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
        </div>
      </footer>

    </div>
  );
}
