const express = require('express');
const conn = require("./connection");
const crypt = require('bcrypt');
require('dotenv').config();
const jwk = require('jsonwebtoken');
const cors = require('cors');
const app = express();
app.use(express.json());
app.use(cors());
app.get('/api/message',(req,res)=>{
    res.json({message:"connected"});
})
const middle = (req,res,next)=>{
    const token = req.headers.authorization;
    if (!token) {
        return res.json("no token");
    }
    next();
   
}
// Registration and login use the `user` table defined in database/product.sql.
app.post("/register", async (req, res) => {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const password = req.body.password;

    if (!name || typeof password !== "string" || password.length < 1) {
        return res.status(400).json({ message: "Username and password are required." });
    }
    if (Buffer.byteLength(password, "utf8") > 72) {
        return res.status(400).json({ message: "Password must be 72 bytes or fewer." });
    }

    try {
        const hashPassword = await crypt.hash(password, 10);
        const insert = "INSERT INTO `user` (username, password) VALUES (?, ?)";
        conn.query(insert, [name, hashPassword], (err) => {
            if (err) {
                if (err.code === "ER_DUP_ENTRY") {
                    return res.status(409).json({ message: "That username is already registered." });
                }
                console.error("Registration database error:", err);
                return res.status(500).json({ message: "Could not create the account. Check the database configuration and user table." });
            }
            return res.status(201).json({ message: "Account created." });
        });
    } catch (err) {
        console.error("Registration error:", err);
        return res.status(500).json({ message: "Could not process the registration request." });
    }
});

app.post("/login", (req, res) => {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const password = req.body.password;
    if (!name || typeof password !== "string") {
        return res.status(400).json({ message: "Username and password are required." });
    }

    const select = "SELECT * FROM `user` WHERE username = ?";
    conn.query(select, [name], async (err, result) => {
        if (err) {
            console.error("Login database error:", err);
            return res.status(500).json({ message: "Could not access the user database." });
        }
        if (!result || result.length < 1) {
            return res.status(401).json({ message: "User not found." });
        }

        try {
            const user = result[0];
            const isMatch = await crypt.compare(password, user.password);
            if (!isMatch) {
                return res.status(401).json({ message: "Incorrect password." });
            }
            const key = process.env.JWT_SECRET || "your-long-secret-key-here";
            const token = jwk.sign(
                { id: user.u_id, name: user.username },
                key,
                { expiresIn: "2h" }
            );
            return res.status(200).json({ token, message: "Login successful." });
        } catch (compareError) {
            console.error("Login error:", compareError);
            return res.status(500).json({ message: "Could not process the login request." });
        }
    });
});


//Insert Into Product Table............................
app.post("/add-product",(req,res)=>{
    const {price,category,quantity} = req.body;
    const insert = "INSERT INTO product(price,category,quantity) values(?,?,?)";
    conn.query(insert,[price,category,quantity],(err,result)=>{
        if (err) {
           return res.json(err); 
        }
        return res.json("product Added"); 
    })
})

// retrieve data from database 

app.get("/select-product",(req,res)=>{
    const select = "SELECT * FROM product";
    conn.query(select,(err,result)=>{
        if(err){
        return res.json(err);
        }
        return res.json(result);
    })
});
app.get('/select-one/:id',(req,res)=>{
    const {id} = req.params;
    const one = "SELECT *  FROM product WHERE p_id = ?";
    conn.query(one,[id],(err,result)=>{
        if(err){
          return res.json({
            clearError:err
          });
        }
        return res.json(result);
    });
})
// update product 

app.put('/update-product/:id',(go,come)=>{
    const {id} = go.params;
    const {price,category,quantity} = go.body;
    const update = "UPDATE product SET price = ? , category = ? , quantity = ?   where p_id = ?";
    conn.query(update,[price,category,quantity,id],(biranze,byemeye)=>{
        if (biranze) {
            return come.json({clearError:biranze});
        }
        return come.json("product updated");
    });
});

// delete product 

app.delete('/delete-product/:id',(req,res)=>{
 const {id} = req.params;
 const deletep = "DELETE from product where p_id = ?";
 conn.query(deletep,[id],(err,result)=>{
    if (err) {
        return res.json({
            clearError:err
        })
        if (result.affectedRows === 0) {
            return res.json('product not found');
        }
        return res.json("product deleted");
    }
 });
});
// product in insert......................................................
app.post("/in/:id",(input,output)=>{
    const id = input.params.id;
    const {quantity}= input.body;
    const select = "SELECT * FROM product where p_id=?";
    conn.query(select,[id],(err,result)=>{
        if (err) {
            return output.json({error:err});
        }
         const product = result[0];
         const price = product.in_price;
         const stock = product.p_stock;
         const insert = "INSERT INTO product_in(p_id,quantity,unit_price,total_price) values(?,?,?,?)";
         conn.query(insert,[id,quantity,price,quantity*price],(err,result)=>{
            if (err) {
                return output.json({error:err})
            }
            const update = "UPDATE product set p_stock = ? where p_id = ?";
            conn.query(update,[quantity + stock,id],(err,result)=>{
               return output.json("product Purchased"); 
            })
            
         })

    })

})


 //product out Insert...................................
 app.post("/out/:id",middle,(req,res)=>{
    const {quantity} = req.body;
  const id = req.params.id;
  const select = "SELECT * FROM product where p_id = ?";
  conn.query(select,[id],(err,result)=>{
    if (err) {
        return res.json(err); 
    }
    if (result.length <1) {
        return res.json("product not Exist"); 
    }
    const product = result[0];
     const stock = product.p_stock;
     const price = product.out_price;
     const pname = product.p_name;
     const insert = "INSERT INTO product_out(p_id,quantity,unit_price,total_price) values(?,?,?,?)";
     if (quantity > stock) {
        return res.json("low Stock");
     }
     conn.query(insert,[id,quantity,price,price*quantity],(err,result)=>{
        if (err) {
           return res.json(err) 
        }
        const update = "update product set p_stock = ? where p_id=?";
        conn.query(update,[stock - quantity,id],(err,result)=>{
            if (err) {
           return res.json(err) 
        }
         return res.json(pname+" is outed");
        })
        
     })

  })
 
 })

app.listen(5000,()=>{
    console.log("server is Running ..");
})