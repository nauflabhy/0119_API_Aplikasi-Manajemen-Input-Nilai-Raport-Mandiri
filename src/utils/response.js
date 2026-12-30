exports.ok = (res, data, message = 'Berhasil', status = 200) =>
  res.status(status).json({ success: true, message, data });

exports.created = (res, data, message = 'Data berhasil ditambahkan') =>
  exports.ok(res, data, message, 201);
