import axios from "axios"

export async function updateUserSalary(userId: string, amount: number): Promise<void> {
    try {
        await axios.post("/api/salary", {
            userId,
            amount,
        })
    } catch (error: any) {
        const message = error?.response?.data?.error || "Erro desconhecido"
        throw new Error(message)
    }
}