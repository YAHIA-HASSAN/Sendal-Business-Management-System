import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { pool, transaction } from './pool.js';

export async function seedDemoData() {
  const hash = await bcrypt.hash('demo123', 10);
  await transaction(async (client) => {
    await client.query(`INSERT INTO "user" (id,username,password_hashed,role,name,start_date,salary,mobile_number) VALUES
      ('admin-demo','admin',$1,'admin','مدير تجريبي','2023-01-15',15000,'01000000002'),
      ('user-demo','noah',$1,'seller','نوح','2024-03-01',8500,'01000000001') ON CONFLICT (id) DO NOTHING`, [hash]);
    await client.query("INSERT INTO category(name) VALUES ('إكسسوارات'),('قطع غيار'),('صوتيات') ON CONFLICT DO NOTHING");
    await client.query(`INSERT INTO customer(id,name,phone_number) VALUES
      ('customer-001','أحمد محمد','01012345678'),('customer-002','محمود علي','01123456789'),('customer-003','سارة حسن','01234567890') ON CONFLICT DO NOTHING`);

    const catalog = [
      ['product-001','شاشة ايفون 13','SCR-IP13',13,'قطع غيار','90 يوم',1250,920],
      ['product-002','شاحن سريع Type-C','CHR-TC20',12,'إكسسوارات','30 يوم',320,190],
      ['product-003','سماعة بلوتوث','AUD-BT01',7,'صوتيات','30 يوم',475,300],
      ['product-004','جراب ايفون 13','CAS-IP13',18,'إكسسوارات','بدون ضمان',180,90],
      ['product-005','كابل شحن Type-C','CBL-TC01',30,'إكسسوارات','30 يوم',120,55],
      ['product-006','بطارية سامسونج A52','BAT-SA52',4,'قطع غيار','90 يوم',680,480],
      ['product-007','لاصقة حماية شاشة','GLS-UNI1',40,'إكسسوارات','بدون ضمان',60,20],
      ['product-008','سماعة سلكية','AUD-WR01',0,'صوتيات','30 يوم',95,45],
    ];
    for (const [id,name,code,stock,category,warranty,sell,buy] of catalog) {
      await client.query('INSERT INTO product(id,name,code,active,category,stock,warranty) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (id) DO NOTHING', [id,name,code,1,category,stock,warranty]);
      await client.query("INSERT INTO selling_price_history(id,product_id,selling_price_per_each,datetime_of_price_update,user_id) VALUES($1,$2,$3,CURRENT_TIMESTAMP,'admin-demo') ON CONFLICT (id) DO NOTHING", [`sell-${id}`,id,sell]);
      await client.query("INSERT INTO buying_price_history(id,product_id,buying_price_per_each,datetime_of_price_update,user_id) VALUES($1,$2,$3,CURRENT_TIMESTAMP,'admin-demo') ON CONFLICT (id) DO NOTHING", [`buy-${id}`,id,buy]);
      if (stock) await client.query("INSERT INTO stock_movement(id,type,quantity,product_id,user_id) VALUES($1,'in',$2,$3,'admin-demo') ON CONFLICT (id) DO NOTHING", [`opening-${id}`,stock,id]);
    }
    await client.query("INSERT INTO cash_drawer(id,balance) VALUES('drawer-main',0) ON CONFLICT (id) DO NOTHING");
    await client.query("INSERT INTO app_metadata(key,value) VALUES('demo_seed_data','seeded') ON CONFLICT (key) DO NOTHING");
  });
}

if (process.argv[1] && process.argv[1].replaceAll('\\', '/').endsWith('/src/db/seed.js')) {
  try {
    await seedDemoData();
    console.log('Demo data is ready. Login: admin/demo123 or noah/demo123.');
  } finally {
    await pool.end();
  }
}
