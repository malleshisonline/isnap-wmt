import { api } from "../../../../../lib/axios";
import { uploadFile } from "../../../teams/employees/api/uploadApi";
import { withCsv } from "../schemas/categorySchema";
const URL="/master-data/categories"

const CSV_UPLOAD_TYPE="category-csv";

const withoutEmpty = (params ={}) =>
     Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v != null))


export const getCategories =async (params)=> {
    const response = (await api.get(URL,{params :withoutEmpty(params)})).data;
    return {categories:response.data?? [],pagination: response.pagination ?? null};

};


export const createCategory = async ({payload,file}) =>{
    const upload = await uploadFile(file, CSV_UPLOAD_TYPE);
    return (await api.post(URL,withCsv(payload,upload))).data

}

export const editCategory = async ({id,payload,file}) => {
    const upload  =file ? await uploadFile(file, CSV_UPLOAD_TYPE) : null;
    return (await api.patch(`${URL}/${id}`,withCsv(payload,upload))).data;
}
export const deleteCategory = async (id) => (await api.delete(`${URL}/${id}`)).data

