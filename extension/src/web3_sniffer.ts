/**
 * RDPS_KAAD — Web3 Ethereum Sniffer
 * Injects a page-world script to intercept window.ethereum calls.
 * Monitors for dangerous approval signatures and posts a message
 * back to the content script world.
 */

/** Dangerous 4-byte selectors and their human-readable names. */
export const APPROVAL_SIGNATURES: Record<string, string> = {
    "0x095ea7b3": "approve(address,uint256)",
    "0xa22cb465": "setApprovalForAll(address,bool)",
    "0x39509351": "increaseAllowance(address,uint256)",
    "0xd505accf": "permit(address,address,uint256,uint256,uint8,bytes32,bytes32)",
};

/**
 * Injects the ethereum interceptor into the page world (main world) so it
 * can access window.ethereum before dApps overwrite it.
 * The injected code communicates back via window.postMessage.
 */
export function injectWeb3Sniffer(): void {
    const script = document.createElement("script");
    script.type = "text/javascript";
    // NOTE: This string is serialised INTO the page context (main world).
    script.textContent = buildInjectedScript();
    (document.documentElement ?? document.head).appendChild(script);
    script.remove(); // Self-destruct after execution
}

function buildInjectedScript(): string {
    // Embed the approval signatures map as a JSON literal in the injected script
    const sigsJSON = JSON.stringify(APPROVAL_SIGNATURES);

    return `(()=>{
  if(window.__RDPS_KAAD_WALLET_HOOK__)return;
  window.__RDPS_KAAD_WALLET_HOOK__=true;

  const SIGS=${sigsJSON};
  const eth=window.ethereum;
  if(!eth||typeof eth.request!=="function")return;

  const origRequest=eth.request.bind(eth);
  eth.request=async function(args){
    try{
      const method=args&&args.method?args.method:"";
      const params=Array.isArray(args&&args.params)?args.params:[];

      // Extract calldata from tx object
      let txData="";let txTo=null;
      if(Array.isArray(params)&&params.length>0){
        const first=Array.isArray(params[0])?params[0][0]:params[0];
        if(first&&typeof first==="object"){
          txData=(first.data||"").toLowerCase();
          txTo=first.to||null;
        }
      }

      const selector=txData.slice(0,10);
      const sigName=SIGS[selector]||null;
      const isUnlimited=/f{64}$/i.test(txData);

      window.postMessage({
        __RDPS_SOURCE__:"RDPS_KAAD_WALLET_HOOK",
        method,selector,sigName,
        isApproval:!!sigName,
        isUnlimited,
        txTo,txData,
        pageUrl:location.href,
        ts:Date.now()
      },"*");
    }catch(_){}
    return origRequest(args);
  };
})();`;
}

export interface Web3HookEvent {
    method: string;
    selector: string;
    sigName: string | null;
    isApproval: boolean;
    isUnlimited: boolean;
    txTo: string | null;
    txData: string;
    pageUrl: string;
    ts: number;
}

/** Parse a raw window.postMessage event into a typed Web3HookEvent or null. */
export function parseWalletMessage(event: MessageEvent): Web3HookEvent | null {
    if (
        event.source !== window ||
        !event.data ||
        event.data.__RDPS_SOURCE__ !== "RDPS_KAAD_WALLET_HOOK"
    ) {
        return null;
    }
    return event.data as Web3HookEvent;
}
