const getBuffer = (file: Express.Multer.File) => {
  if (!file?.buffer?.length || !file.mimetype.startsWith("image/")) {
    return null;
  }

  return {
    content: `data:${file.mimetype};base64,${file.buffer.toString("base64")}`,
  };
};

export default getBuffer;
