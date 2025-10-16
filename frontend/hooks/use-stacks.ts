import {
  addLiquidity,
  checkPoolExists,
  createPool,
  getPoolIdForTokens,
  Pool,
  removeLiquidity,
  swap,
} from "@/lib/amm";
import {
  AppConfig,
  openContractCall,
  showConnect,
  type UserData,
  UserSession,
} from "@stacks/connect";
import { PostConditionMode } from "@stacks/transactions";
import { useEffect, useState } from "react";

const appDetails = {
  name: "Full Range AMM",
  icon: "https://cryptologos.cc/logos/stacks-stx-logo.png",
};

// Pool existence interfaces for external use
export interface UsePoolExistsResult {
  exists: boolean | null;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

export interface UsePoolExistsByTokensResult extends UsePoolExistsResult {
  poolId: string | null;
}

export function useStacks() {
  const [userData, setUserData] = useState<UserData | null>(null);

  const appConfig = new AppConfig(["store_write"]);
  const userSession = new UserSession({ appConfig });

  function connectWallet() {
    showConnect({
      appDetails,
      onFinish: () => {
        window.location.reload();
      },
      userSession,
    });
  }

  function disconnectWallet() {
    userSession.signUserOut();
    setUserData(null);
  }

  async function handleCreatePool(token0: string, token1: string, fee: number) {
    try {
      if (!userData) throw new Error("User not connected");
      const options = await createPool(token0, token1, fee);
      await openContractCall({
        ...options,
        appDetails,
        onFinish: (data) => {
          window.alert("Sent create pool transaction");
          console.log(data);
        },
        postConditionMode: PostConditionMode.Allow,
      });
    } catch (_err) {
      const err = _err as Error;
      console.log(err);
      window.alert(err.message);
      return;
    }
  }

  async function handleSwap(pool: Pool, amount: number, zeroForOne: boolean) {
    try {
      if (!userData) throw new Error("User not connected");
      const options = await swap(pool, amount, zeroForOne);
      await openContractCall({
        ...options,
        appDetails,
        onFinish: (data) => {
          window.alert("Sent swap transaction");
          console.log(data);
        },
        postConditionMode: PostConditionMode.Allow,
      });
    } catch (_err) {
      const err = _err as Error;
      console.log(err);
      window.alert(err.message);
      return;
    }
  }

  async function handleAddLiquidity(
    pool: Pool,
    amount0: number,
    amount1: number
  ) {
    try {
      if (!userData) throw new Error("User not connected");
      const options = await addLiquidity(pool, amount0, amount1);
      await openContractCall({
        ...options,
        appDetails,
        onFinish: (data) => {
          window.alert("Sent add liquidity transaction");
          console.log({ data });
        },
        postConditionMode: PostConditionMode.Allow,
      });
    } catch (_err) {
      const err = _err as Error;
      console.log(err);
      window.alert(err.message);
      return;
    }
  }

  async function handleRemoveLiquidity(pool: Pool, liquidity: number) {
    try {
      if (!userData) throw new Error("User not connected");
      const options = await removeLiquidity(pool, liquidity);
      await openContractCall({
        ...options,
        appDetails,
        onFinish: (data) => {
          window.alert("Sent remove liquidity transaction");
          console.log(data);
        },
        postConditionMode: PostConditionMode.Allow,
      });
    } catch (_err) {
      const err = _err as Error;
      console.log(err);
      window.alert(err.message);
      return;
    }
  }

  // Pool existence functions
  async function checkPoolExistence(poolId: string): Promise<boolean> {
    try {
      return await checkPoolExists(poolId);
    } catch (err) {
      console.error("Error checking pool existence:", err);
      return false;
    }
  }

  async function getPoolIdForTokenPair(token0: string, token1: string, fee: number): Promise<string | null> {
    try {
      return await getPoolIdForTokens(token0, token1, fee);
    } catch (err) {
      console.error("Error getting pool ID:", err);
      return null;
    }
  }

  useEffect(() => {
    if (userSession.isSignInPending()) {
      userSession.handlePendingSignIn().then((userData) => {
        setUserData(userData);
      });
    } else if (userSession.isUserSignedIn()) {
      setUserData(userSession.loadUserData());
    }
  }, []);

  return {
    userData,
    handleCreatePool,
    handleSwap,
    handleAddLiquidity,
    handleRemoveLiquidity,
    connectWallet,
    disconnectWallet,
    checkPoolExistence,
    getPoolIdForTokenPair,
  };
}

// Dedicated pool existence hooks
export function usePoolExists(poolId: string | null): UsePoolExistsResult {
  const [exists, setExists] = useState<boolean | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const checkExists = async () => {
    if (!poolId) {
      setExists(null);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const result = await checkPoolExists(poolId);
      setExists(result);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to check pool existence";
      setError(errorMessage);
      setExists(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkExists();
  }, [poolId]);

  return {
    exists,
    loading,
    error,
    refetch: checkExists,
  };
}

export function usePoolExistsByTokens(
  token0: string | null,
  token1: string | null,
  fee: number | null
): UsePoolExistsByTokensResult {
  const [poolId, setPoolId] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const poolExistsResult = usePoolExists(poolId);

  const checkPoolId = async () => {
    if (!token0 || !token1 || fee === null) {
      setPoolId(null);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const id = await getPoolIdForTokens(token0, token1, fee);
      setPoolId(id);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to get pool ID";
      setError(errorMessage);
      setPoolId(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkPoolId();
  }, [token0, token1, fee]);

  return {
    poolId,
    exists: poolExistsResult.exists,
    loading: loading || poolExistsResult.loading,
    error: error || poolExistsResult.error,
    refetch: () => {
      checkPoolId();
      poolExistsResult.refetch();
    },
  };
}
