import axios from "axios";

const api=axios.create({
    baseURL:import.meta.env.BASE_URL,
    withCredentials:true,
    headers:{
        "Content-Type": "application/json",
    }
})

export const loginUser=async(credientials)=>{

    const response=await api.post('/api/v1/auth/login')

    return response.data

}