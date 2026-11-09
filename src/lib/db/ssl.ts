import { rootCertificates } from "node:tls";

export function getDatabaseTlsConfig(
    nodeEnv: "development" | "test" | "production",
    customCa?: string,
) {
    if (nodeEnv !== "production") return undefined;

    return {
        rejectUnauthorized: true as const,
        ...(customCa ? { ca: [...rootCertificates, customCa] } : {}),
    };
}