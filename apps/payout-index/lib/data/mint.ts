import { type CallRef, type RpcOptions, rpc } from "@long-tail/core";

/**
 * Mint audit on Solana (DATA-CHECKS §1, option 1): current supply and whether a mint or freeze
 * authority is still set, read with `getAccountInfo`. An open mint authority means the supply
 * can still grow; a freeze authority means holders' accounts can be frozen.
 */
export interface MintAudit {
  mint: string;
  supply: string;
  decimals: number;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  program: "spl-token" | "token-2022" | "unknown";
  ref: CallRef;
}

interface ParsedMint {
  value: {
    owner: string;
    data: {
      parsed?: {
        type?: string;
        info?: {
          supply?: string;
          decimals?: number;
          mintAuthority?: string | null;
          freezeAuthority?: string | null;
        };
      };
    };
  } | null;
}

export async function auditMint(mint: string, opts: RpcOptions): Promise<MintAudit | null> {
  const { result, ref } = await rpc<ParsedMint>(
    "getAccountInfo",
    [mint, { encoding: "jsonParsed", commitment: "finalized" }],
    opts,
    { mint },
  );
  const info = result.value?.data.parsed?.info;
  if (!result.value || result.value.data.parsed?.type !== "mint" || !info) return null;
  const owner = result.value.owner;
  return {
    mint,
    supply: info.supply ?? "0",
    decimals: info.decimals ?? 0,
    mintAuthority: info.mintAuthority ?? null,
    freezeAuthority: info.freezeAuthority ?? null,
    program:
      owner === "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        ? "spl-token"
        : owner === "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"
          ? "token-2022"
          : "unknown",
    ref,
  };
}
