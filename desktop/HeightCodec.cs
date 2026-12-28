using System.Buffers.Binary;
using System.IO.Compression;

// The catalog pins 8-bit, non-interlaced RGB PNGs. Only two scanlines are retained.
internal static class HeightCodec
{
    static int Number(ReadOnlySpan<byte> b) => BinaryPrimitives.ReadInt32BigEndian(b);
    static int Paeth(int a,int b,int c){
        int da=Math.Abs(b-c), db=Math.Abs(a-c), dc=Math.Abs(a+b-2*c);
        return da<=db && da<=dc ? a : db<=dc ? b : c;
    }
    public static void Pack(byte[] png, int width, int height, Stream output, CancellationToken token){
        if(png.Length<40 || !png.AsSpan(1,3).SequenceEqual("PNG"u8) ||
           Number(png.AsSpan(16))!=width || Number(png.AsSpan(20))!=height ||
           png[24]!=8 || png[25]!=2 || png[28]!=0)throw new InvalidDataException("Неверная сетка высот.");
        // Compact IDAT payloads in place. The caller has already checked the SHA-256.
        int size=0;
        for(int p=8;p<=png.Length-12;){
            int n=Number(png.AsSpan(p));
            if(n<0||n>png.Length-p-12)throw new InvalidDataException();
            if(png.AsSpan(p+4,4).SequenceEqual("IDAT"u8)){
                Buffer.BlockCopy(png,p+8,png,size,n);
                size+=n;
            }
            p+=n+12;
        }
        using var source=new MemoryStream(png,0,size,false);
        using var pixels=new ZLibStream(source,CompressionMode.Decompress);
        using var compressed=new GZipStream(output,CompressionLevel.Optimal,leaveOpen:true);
        using var dest=new BinaryWriter(compressed);
        byte[] previous=new byte[3*width+3], line=new byte[previous.Length], packed=new byte[width*3];
        dest.Write(0x31435241); // ARC1
        dest.Write(width);dest.Write(height);
        for(int y=0;y<height;y++){
            token.ThrowIfCancellationRequested();
            int filter=pixels.ReadByte();
            if(filter is <0 or >4)throw new InvalidDataException();
            pixels.ReadExactly(line.AsSpan(3));
            int last=0,repeat=0,pos=0;
            for(int i=3;i<line.Length;i++){
                if(filter!=0){
                    int a=line[i-3],b=previous[i],c=previous[i-3];
                    int adjust=filter switch {1=>a,2=>b,3=>(a+b)/2,_=>Paeth(a,b,c)};
                    line[i]=unchecked((byte)(line[i]+adjust));
                }
                if(i%3!=2)continue;
                int value=255+line[i-2]-line[i];
                if(value==last){
                    if(++repeat==128){packed[pos++]=127;repeat=0;}
                    continue;
                }
                if(repeat!=0){packed[pos++]=(byte)(repeat-1);repeat=0;}
                int delta=value-last;
                if(delta>=-63 && delta<=63)packed[pos++]=(byte)(191+delta);
                else {packed[pos++]=255;packed[pos++]=(byte)value;packed[pos++]=(byte)(value>>8);}
                last=value;
            }
            if(repeat!=0)packed[pos++]=(byte)(repeat-1);
            dest.Write(checked((ushort)pos));
            dest.Write(packed,0,pos);
            (line,previous)=(previous,line);
        }
        if(pixels.ReadByte()!=-1)throw new InvalidDataException();
    }
}
